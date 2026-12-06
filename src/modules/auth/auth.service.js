import { config } from '../../config/index.js';
import { randomToken, sha256 } from '../../lib/crypto.js';
import { BadRequestError, ConflictError, UnauthorizedError } from '../../lib/errors.js';
import { sendMail } from '../../lib/mailer.js';
import { hashPassword, verifyPassword } from '../../lib/passwords.js';
import { Tenant } from '../../models/tenant.model.js';
import { ROLES, User } from '../../models/user.model.js';
import { createSession } from './tokens.js';

export async function register({ organizationName, name, email, password }) {
  if (await User.exists({ email })) {
    throw new ConflictError('An account with this email already exists');
  }

  const tenant = await Tenant.create({ name: organizationName });
  const user = await User.create({
    tenantId: tenant._id,
    name,
    email,
    role: ROLES.OWNER,
    passwordHash: await hashPassword(password),
  });
  return createSession(user);
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();
  return createSession(user);
}

export async function logout(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function requestPasswordReset(email, { origin }) {
  const user = await User.findOne({ email });
  if (!user) return;

  const token = randomToken();
  const ttlMinutes = config.auth.passwordResetTtlMinutes;
  user.passwordReset = {
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
  };
  await user.save();

  const resetUrl = new URL('/reset-password', origin);
  resetUrl.searchParams.set('token', token);

  await sendMail({
    to: user.email,
    subject: 'Reset your Ledgerline password',
    template: 'password-reset',
    context: { name: user.name, resetUrl: resetUrl.href, ttlMinutes },
  });
}

export async function resetPassword({ token, password }) {
  const user = await User.findOne({
    'passwordReset.tokenHash': sha256(token),
    'passwordReset.expiresAt': { $gt: new Date() },
  });
  if (!user) {
    throw new BadRequestError('This reset link is invalid or has expired');
  }

  user.passwordHash = await hashPassword(password);
  user.passwordReset = undefined;
  await user.save();
}
