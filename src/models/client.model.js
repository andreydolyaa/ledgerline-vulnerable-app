import mongoose from 'mongoose';
import { schemaOptions } from './schema-options.js';

const clientSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    email: { type: String, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    address: { type: String, trim: true, maxlength: 500 },
  },
  schemaOptions(),
);

clientSchema.index({ tenantId: 1, name: 1 });

export const Client = mongoose.model('Client', clientSchema);
