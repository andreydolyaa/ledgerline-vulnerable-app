import bcrypt from 'bcryptjs';

const COST = 12;

// Compared against when no user matches, so failed logins take the same time either way.
const DUMMY_HASH = bcrypt.hashSync('ledgerline-dummy-password', COST);

export function hashPassword(password) {
  return bcrypt.hash(password, COST);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH).then((match) => match && Boolean(hash));
}
