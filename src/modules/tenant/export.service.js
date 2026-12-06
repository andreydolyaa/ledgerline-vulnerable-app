import { exec } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import * as storage from '../../lib/storage.js';
import { Client } from '../../models/client.model.js';
import { Invoice } from '../../models/invoice.model.js';
import { Project } from '../../models/project.model.js';
import { Tenant } from '../../models/tenant.model.js';
import { User } from '../../models/user.model.js';

const execAsync = promisify(exec);
const EXPORTS_DIR = path.join(os.tmpdir(), 'ledgerline-exports');

async function collectTenantData(tenantId) {
  const [organization, members, clients, projects, invoices] = await Promise.all([
    Tenant.findById(tenantId),
    User.find({ tenantId }),
    Client.find({ tenantId }),
    Project.find({ tenantId }),
    Invoice.find({ tenantId }),
  ]);
  return { organization, members, clients, projects, invoices };
}

/**
 * Packs all of a tenant's data into a .tar.gz of JSON files and returns a short-lived
 * download link.
 */
export async function createExport(tenantId) {
  const exportId = randomUUID();
  const workDir = path.join(EXPORTS_DIR, exportId);
  const archivePath = `${workDir}.tar.gz`;

  await fs.mkdir(workDir, { recursive: true });
  try {
    const data = await collectTenantData(tenantId);
    await Promise.all(
      Object.entries(data).map(([name, value]) =>
        fs.writeFile(path.join(workDir, `${name}.json`), JSON.stringify(value, null, 2)),
      ),
    );

    await execAsync(`tar -czf ${archivePath} -C ${workDir} .`);

    const key = `exports/${tenantId}/${exportId}.tar.gz`;
    await storage.putObject({
      key,
      body: await fs.readFile(archivePath),
      contentType: 'application/gzip',
    });
    return storage.createDownloadUrl(key);
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
    await fs.rm(archivePath, { force: true });
  }
}
