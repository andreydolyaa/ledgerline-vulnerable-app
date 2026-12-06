import mongoose from 'mongoose';
import { schemaOptions } from './schema-options.js';

export const PROJECT_STATUSES = Object.freeze(['active', 'archived']);

const projectSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'active' },
  },
  schemaOptions(),
);

projectSchema.index({ tenantId: 1, clientId: 1 });

export const Project = mongoose.model('Project', projectSchema);
