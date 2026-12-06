import mongoose from 'mongoose';
import { schemaOptions } from './schema-options.js';

export const ROLES = Object.freeze({ OWNER: 'owner', ADMIN: 'admin', MEMBER: 'member' });

export const ROLE_RANK = Object.freeze({ owner: 3, admin: 2, member: 1 });

const userSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.MEMBER },
    isPlatformAdmin: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    oauth: {
      provider: { type: String },
      subject: { type: String },
    },
    passwordReset: {
      tokenHash: { type: String, select: false },
      expiresAt: { type: Date },
    },
    lastLoginAt: { type: Date },
  },
  schemaOptions({ hidden: ['passwordHash', 'passwordReset', 'tokenVersion', 'oauth'] }),
);

userSchema.index(
  { 'oauth.provider': 1, 'oauth.subject': 1 },
  { unique: true, partialFilterExpression: { 'oauth.subject': { $type: 'string' } } },
);

export const User = mongoose.model('User', userSchema);
