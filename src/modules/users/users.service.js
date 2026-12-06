import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { ROLE_RANK, User } from '../../models/user.model.js';

export function assertCanAssignRole(actor, role) {
  if (ROLE_RANK[role] >= ROLE_RANK[actor.role]) {
    throw new ForbiddenError('You can only assign roles below your own');
  }
}

function assertCanManage(actor, target) {
  if (actor.id === target.id) {
    throw new ForbiddenError('You cannot change your own membership');
  }
  if (ROLE_RANK[target.role] >= ROLE_RANK[actor.role]) {
    throw new ForbiddenError('You can only manage members below your own role');
  }
}

async function findMember(tenantId, userId) {
  const user = await User.findOne({ _id: userId, tenantId });
  if (!user) throw new NotFoundError('Member');
  return user;
}

export async function listMembers(tenantId) {
  return User.find({ tenantId }).sort({ name: 1 });
}

export async function changeRole(actor, userId, role) {
  assertCanAssignRole(actor, role);
  const member = await findMember(actor.tenantId, userId);

  member.role = role;
  await member.save();
  return member;
}

export async function removeMember(actor, userId) {
  const member = await findMember(actor.tenantId, userId);
  assertCanManage(actor, member);
  await member.deleteOne();
}
