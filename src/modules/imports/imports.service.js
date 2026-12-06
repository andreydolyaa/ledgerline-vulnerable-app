import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { BadRequestError } from '../../lib/errors.js';
import { assertPublicHttpUrl } from '../../lib/outbound-url.js';
import { Client } from '../../models/client.model.js';

const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 1_000_000;
const MAX_ROWS = 1000;
const SAMPLE_LINES = 10;

const emptyToUndefined = (value) => (value === '' ? undefined : value);

const clientRow = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.preprocess(emptyToUndefined, z.email().toLowerCase().optional()),
  phone: z.preprocess(emptyToUndefined, z.string().max(40).optional()),
  address: z.preprocess(emptyToUndefined, z.string().max(500).optional()),
});

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { accept: 'text/csv, text/plain;q=0.9, */*;q=0.1' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new BadRequestError(`The source responded with HTTP ${response.status}`);
  }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) {
    throw new BadRequestError('The source file is larger than 1 MB');
  }

  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_BYTES) {
    throw new BadRequestError('The source file is larger than 1 MB');
  }
  return new TextDecoder().decode(body);
}

function parseRows(text) {
  let records;
  try {
    records = parse(text, {
      bom: true,
      columns: (header) => header.map((column) => column.trim().toLowerCase()),
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
    });
  } catch (err) {
    throw new BadRequestError(`Could not parse the CSV file: ${err.message}`);
  }
  if (records.length > MAX_ROWS) {
    throw new BadRequestError(`Imports are limited to ${MAX_ROWS} rows`);
  }

  const valid = [];
  const skipped = [];
  records.forEach((record, index) => {
    const result = clientRow.safeParse(record);
    if (result.success) valid.push(result.data);
    else skipped.push({ row: index + 2, reason: result.error.issues[0].message });
  });
  return { valid, skipped };
}

/**
 * Imports clients from a CSV file at a public URL. With `dryRun` (the default) nothing is
 * written; the response shows a sample of the file so the user can check it first.
 */
export async function importClients(tenantId, { url, dryRun }) {
  const source = await assertPublicHttpUrl(url);
  const text = await fetchText(source);

  if (dryRun) {
    return {
      dryRun: true,
      source: source.href,
      sample: text.split(/\r?\n/).slice(0, SAMPLE_LINES),
    };
  }

  const { valid, skipped } = parseRows(text);
  await Client.insertMany(valid.map((client) => ({ ...client, tenantId })));
  return { dryRun: false, source: source.href, imported: valid.length, skipped };
}
