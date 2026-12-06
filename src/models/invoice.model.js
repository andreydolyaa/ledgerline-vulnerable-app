import mongoose from 'mongoose';
import { schemaOptions } from './schema-options.js';

export const INVOICE_STATUSES = Object.freeze(['draft', 'sent', 'paid', 'void']);

const lineItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 500 },
    quantity: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { _id: false },
);

const invoiceSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
    number: { type: String, required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    status: { type: String, enum: INVOICE_STATUSES, default: 'draft' },
    currency: { type: String, default: 'USD', match: /^[A-Z]{3}$/ },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date },
    lineItems: { type: [lineItemSchema], default: [] },
    totalCents: { type: Number, default: 0 },
    amountPaidCents: { type: Number, default: 0 },
    // Shown to the client on the invoice.
    notes: { type: String, trim: true, maxlength: 2000 },
    // Visible to the team only.
    internalNotes: { type: String, trim: true, maxlength: 2000 },
    shareToken: { type: String },
    sentAt: { type: Date },
    paidAt: { type: Date },
    voidedAt: { type: Date },
    payment: {
      sessionId: { type: String },
      reference: { type: String },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  schemaOptions(),
);

invoiceSchema.index({ tenantId: 1, number: 1 }, { unique: true });
invoiceSchema.index({ tenantId: 1, status: 1, createdAt: -1 });
invoiceSchema.index({ shareToken: 1 }, { unique: true, sparse: true });

invoiceSchema.virtual('client', {
  ref: 'Client',
  localField: 'clientId',
  foreignField: '_id',
  justOne: true,
});

invoiceSchema.virtual('project', {
  ref: 'Project',
  localField: 'projectId',
  foreignField: '_id',
  justOne: true,
});

invoiceSchema.pre('validate', function computeTotal() {
  this.totalCents = Math.round(
    this.lineItems.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0),
  );
});

export const Invoice = mongoose.model('Invoice', invoiceSchema);
