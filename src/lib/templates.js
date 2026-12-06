import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Handlebars from 'handlebars';
import { formatMoney } from './money.js';

const TEMPLATES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../templates');

const hbs = Handlebars.create();

hbs.registerHelper('money', (cents, currency) => new hbs.SafeString(formatMoney(cents, currency)));

hbs.registerHelper('date', (value) =>
  value ? new Date(value).toLocaleDateString('en-US', { dateStyle: 'medium' }) : '',
);

hbs.registerHelper(
  'nl2br',
  (text) => new hbs.SafeString(String(text ?? '').replace(/\r?\n/g, '<br>')),
);

hbs.registerHelper('eq', (a, b) => a === b);

hbs.registerHelper('multiply', (a, b) => a * b);

function readTemplates(dir) {
  return fs
    .readdirSync(dir, { recursive: true })
    .filter((file) => file.endsWith('.hbs'))
    .map((file) => ({
      name: file
        .replace(/\.hbs$/, '')
        .split(path.sep)
        .join('/'),
      source: fs.readFileSync(path.join(dir, file), 'utf8'),
    }));
}

const compiled = new Map();

for (const { name, source } of readTemplates(TEMPLATES_DIR)) {
  if (name.startsWith('partials/')) {
    hbs.registerPartial(name.slice('partials/'.length), source);
  } else {
    compiled.set(name, hbs.compile(source, { strict: false }));
  }
}

export function render(name, context) {
  const template = compiled.get(name);
  if (!template) throw new Error(`Unknown template: ${name}`);
  return template(context);
}
