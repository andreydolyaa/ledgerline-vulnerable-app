import { BadRequestError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/passwords.js';
import { Tenant } from '../../models/tenant.model.js';
import { User } from '../../models/user.model.js';
import { createSession } from '../auth/tokens.js';

export async function getProfile(userId) {
  const user = await User.findById(userId);
  const tenant = await Tenant.findById(user.tenantId).select('name');
  return { ...user.toJSON(), tenant: { id: tenant.id, name: tenant.name } };
}

export async function updateProfile(userId, { name }) {
  return User.findByIdAndUpdate(userId, { name }, { returnDocument: 'after', runValidators: true });
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new BadRequestError('Current password is incorrect');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1;
  await user.save();
  return createSession(user);
}
