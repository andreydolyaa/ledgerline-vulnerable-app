import mongoose from 'mongoose';
import { schemaOptions } from './schema-options.js';

const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 500 },
    defaultCurrency: { type: String, default: 'USD', match: /^[A-Z]{3}$/ },
    invoicePrefix: { type: String, default: 'INV', uppercase: true, match: /^[A-Z0-9]{1,10}$/ },
    invoiceSequence: { type: Number, default: 0 },
  },
  schemaOptions({ hidden: ['invoiceSequence'] }),
);

export const Tenant = mongoose.model('Tenant', tenantSchema);
