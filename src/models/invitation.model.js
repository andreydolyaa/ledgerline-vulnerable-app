import mongoose from 'mongoose';
import { ROLES } from './user.model.js';
import { schemaOptions } from './schema-options.js';

const invitationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: [ROLES.ADMIN, ROLES.MEMBER], required: true },
    token: { type: String, required: true, unique: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  schemaOptions({ hidden: ['token'] }),
);

export const Invitation = mongoose.model('Invitation', invitationSchema);
