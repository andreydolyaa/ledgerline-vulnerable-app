import { config } from '../../config/index.js';
import { randomToken } from '../../lib/crypto.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../lib/errors.js';
import { sendMail } from '../../lib/mailer.js';
import { hashPassword } from '../../lib/passwords.js';
import { Invitation } from '../../models/invitation.model.js';
import { Tenant } from '../../models/tenant.model.js';
import { User } from '../../models/user.model.js';
import { createSession } from '../auth/tokens.js';
import { assertCanAssignRole } from './users.service.js';

function inviteUrl(invitation) {
  const url = new URL('/accept-invite', config.app.url);
  url.searchParams.set('token', invitation.token);
  return url.href;
}

function serialize(invitation) {
  return { ...invitation.toJSON(), inviteUrl: inviteUrl(invitation) };
}

export async function listInvitations(tenantId) {
  const invitations = await Invitation.find({
    tenantId,
    acceptedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
  return invitations.map(serialize);
}

export async function createInvitation(actor, { email, role }) {
  assertCanAssignRole(actor, role);
  if (await User.exists({ email })) {
    throw new ConflictError('This email already belongs to a Ledgerline account');
  }

  const ttlMs = config.auth.invitationTtlDays * 24 * 60 * 60 * 1000;
  const invitation = await Invitation.create({
    tenantId: actor.tenantId,
    email,
    role,
    token: randomToken(),
    invitedBy: actor.id,
    expiresAt: new Date(Date.now() + ttlMs),
  });

  const tenant = await Tenant.findById(actor.tenantId);
  await sendMail({
    to: email,
    subject: `You're invited to join ${tenant.name} on Ledgerline`,
    template: 'invitation',
    context: { tenantName: tenant.name, inviteUrl: inviteUrl(invitation), role },
  });
  return serialize(invitation);
}

export async function revokeInvitation(tenantId, invitationId) {
  const { deletedCount } = await Invitation.deleteOne({
    _id: invitationId,
    tenantId,
    acceptedAt: null,
  });
  if (deletedCount === 0) throw new NotFoundError('Invitation');
}

export async function acceptInvitation(token, { name, password }) {
  const invitation = await Invitation.findOne({
    token,
    acceptedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!invitation) {
    throw new BadRequestError('This invitation is invalid or has expired');
  }
  if (await User.exists({ email: invitation.email })) {
    throw new ConflictError('This email already belongs to a Ledgerline account');
  }

  const user = await User.create({
    tenantId: invitation.tenantId,
    email: invitation.email,
    name,
    role: invitation.role,
    passwordHash: await hashPassword(password),
  });

  invitation.acceptedAt = new Date();
  await invitation.save();
  return createSession(user);
}
