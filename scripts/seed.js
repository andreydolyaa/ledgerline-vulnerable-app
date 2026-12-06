// Resets the database and loads demo data: two customer organizations plus a platform admin.
// Usage: npm run seed   (or inside Docker: docker compose exec api npm run seed)

import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { config } from '../src/config/index.js';
import { randomToken } from '../src/lib/crypto.js';
import { connectDatabase, disconnectDatabase } from '../src/lib/db.js';
import { hashPassword } from '../src/lib/passwords.js';
import * as storage from '../src/lib/storage.js';
import { Attachment } from '../src/models/attachment.model.js';
import { Client } from '../src/models/client.model.js';
import { Invitation } from '../src/models/invitation.model.js';
import { Invoice } from '../src/models/invoice.model.js';
import { Project } from '../src/models/project.model.js';
import { Tenant } from '../src/models/tenant.model.js';
import { User } from '../src/models/user.model.js';

const PASSWORD = 'Password123!';
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days) => new Date(Date.now() + days * DAY);

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

const ORGANIZATIONS = [
  {
    tenant: {
      name: 'Acme Studio',
      invoicePrefix: 'ACME',
      address: '12 Market Street\nSpringfield',
    },
    users: [
      { name: 'Alice Owner', email: 'alice@acme.test', role: 'owner' },
      { name: 'Bob Admin', email: 'bob@acme.test', role: 'admin' },
      { name: 'Carol Member', email: 'carol@acme.test', role: 'member' },
    ],
    clients: [
      {
        name: 'Blue Harbor Cafe',
        email: 'accounts@blueharbor.test',
        address: '4 Pier Road\nPortsmouth',
      },
      { name: 'Kestrel Labs', email: 'billing@kestrel.test', phone: '+1 555 0101' },
    ],
    projects: [
      { client: 0, name: 'Brand refresh' },
      { client: 1, name: 'Marketing site' },
    ],
    invoices: [
      {
        client: 0,
        project: 0,
        status: 'draft',
        dueDate: daysFromNow(30),
        lineItems: [{ description: 'Logo concepts', quantity: 1, unitPriceCents: 120000 }],
        notes: 'Thanks for your business!',
      },
      {
        client: 1,
        project: 1,
        status: 'sent',
        dueDate: daysFromNow(14),
        lineItems: [
          { description: 'Design sprint', quantity: 5, unitPriceCents: 90000 },
          { description: 'Hosting setup', quantity: 1, unitPriceCents: 25000 },
        ],
        notes: 'Payment due within 14 days.\nBank transfer or card accepted.',
        internalNotes: 'Agreed to a 5% discount on the next invoice.',
        attachment: {
          filename: 'timesheet.csv',
          contentType: 'text/csv',
          body: Buffer.from('date,hours\n2026-11-02,6\n2026-11-03,7.5\n'),
        },
      },
      {
        client: 0,
        status: 'paid',
        dueDate: daysFromNow(-10),
        lineItems: [{ description: 'Menu design', quantity: 1, unitPriceCents: 45000 }],
      },
    ],
    invitations: [{ email: 'dan@acme.test', role: 'member' }],
  },
  {
    tenant: {
      name: 'Globex Corp',
      invoicePrefix: 'GLX',
      address: '900 Industrial Ave\nCypress Creek',
      defaultCurrency: 'EUR',
    },
    users: [
      { name: 'Dave Owner', email: 'dave@globex.test', role: 'owner' },
      { name: 'Erin Admin', email: 'erin@globex.test', role: 'admin' },
      { name: 'Frank Member', email: 'frank@globex.test', role: 'member' },
    ],
    clients: [
      {
        name: 'Orbit Logistics',
        email: 'ap@orbit.test',
        phone: '+49 30 555 0199',
        address: 'Hafenstrasse 8\nHamburg',
      },
      { name: 'Sunrise Dental', email: 'office@sunrise.test' },
    ],
    projects: [{ client: 0, name: 'Fleet dashboard' }],
    invoices: [
      {
        client: 0,
        project: 0,
        status: 'sent',
        dueDate: daysFromNow(7),
        lineItems: [{ description: 'Dashboard development', quantity: 40, unitPriceCents: 11000 }],
        notes: 'Please reference the invoice number with your payment.',
        internalNotes:
          'Orbit is 60 days late on the last invoice. No further credit without CFO approval.',
        attachment: {
          filename: 'signed-contract.pdf',
          contentType: 'application/pdf',
          body: SAMPLE_PDF,
        },
      },
      {
        client: 1,
        status: 'draft',
        lineItems: [{ description: 'Patient portal audit', quantity: 1, unitPriceCents: 300000 }],
      },
      {
        client: 0,
        status: 'paid',
        dueDate: daysFromNow(-20),
        lineItems: [{ description: 'Discovery workshop', quantity: 2, unitPriceCents: 150000 }],
      },
    ],
    invitations: [{ email: 'grace@globex.test', role: 'admin' }],
  },
];

async function createOrganization(spec, passwordHash) {
  const tenant = await Tenant.create(spec.tenant);
  const users = await User.create(
    spec.users.map((u) => ({ ...u, tenantId: tenant._id, passwordHash })),
  );
  const clients = await Client.create(spec.clients.map((c) => ({ ...c, tenantId: tenant._id })));
  const projects = await Project.create(
    spec.projects.map(({ client, ...p }) => ({
      ...p,
      tenantId: tenant._id,
      clientId: clients[client]._id,
    })),
  );

  const invoices = [];
  for (const [index, { client, project, attachment, ...fields }] of spec.invoices.entries()) {
    const invoice = await Invoice.create({
      ...fields,
      tenantId: tenant._id,
      number: `${tenant.invoicePrefix}-${String(index + 1).padStart(5, '0')}`,
      currency: tenant.defaultCurrency,
      clientId: clients[client]._id,
      projectId: project === undefined ? undefined : projects[project]._id,
      createdBy: users[0]._id,
      ...(fields.status !== 'draft' && { shareToken: randomToken(24), sentAt: daysFromNow(-3) }),
      ...(fields.status === 'paid' && { paidAt: daysFromNow(-1) }),
    });
    if (invoice.status === 'paid') {
      invoice.amountPaidCents = invoice.totalCents;
      await invoice.save();
    }

    if (attachment) {
      const key = `${tenant.id}/${invoice.id}/${randomUUID()}-${attachment.filename}`;
      await storage.putObject({ key, body: attachment.body, contentType: attachment.contentType });
      await Attachment.create({
        tenantId: tenant._id,
        invoiceId: invoice._id,
        key,
        filename: attachment.filename,
        contentType: attachment.contentType,
        size: attachment.body.length,
        uploadedBy: users[0]._id,
      });
    }
    invoices.push(invoice);
  }
  tenant.invoiceSequence = invoices.length;
  await tenant.save();

  await Invitation.create(
    spec.invitations.map((inv) => ({
      ...inv,
      tenantId: tenant._id,
      token: randomToken(),
      invitedBy: users[0]._id,
      expiresAt: daysFromNow(config.auth.invitationTtlDays),
    })),
  );

  return { tenant, users, invoices };
}

async function main() {
  await connectDatabase();
  await mongoose.connection.dropDatabase();
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));

  const passwordHash = await hashPassword(PASSWORD);

  const ops = await Tenant.create({ name: 'Ledgerline Ops', invoicePrefix: 'OPS' });
  await User.create({
    tenantId: ops._id,
    name: 'Platform Admin',
    email: 'root@ledgerline.test',
    role: 'owner',
    isPlatformAdmin: true,
    passwordHash,
  });

  for (const spec of ORGANIZATIONS) {
    const { tenant, users, invoices } = await createOrganization(spec, passwordHash);
    console.log(`\n${tenant.name}`);
    users.forEach((u) => console.log(`  ${u.role.padEnd(6)} ${u.email}`));
    invoices
      .filter((i) => i.shareToken)
      .forEach((i) =>
        console.log(`  ${i.number} client link: ${config.app.url}/i/${i.shareToken}`),
      );
  }

  console.log('\nPlatform admin: root@ledgerline.test');
  console.log(`Password for every account: ${PASSWORD}\n`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDatabase();
  process.exit(1);
});
