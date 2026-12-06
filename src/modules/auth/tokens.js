import jwt from 'jsonwebtoken';
import { config } from '../../config/index.js';
import { UnauthorizedError } from '../../lib/errors.js';

const ISSUER = 'ledgerline';

export function signAccessToken(user) {
  return jwt.sign(
    { tid: user.tenantId.toString(), ver: user.tokenVersion },
    config.auth.jwtSecret,
    { subject: user.id, issuer: ISSUER, expiresIn: config.auth.jwtTtl },
  );
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, config.auth.jwtSecret, { issuer: ISSUER });
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export function createSession(user) {
  return {
    accessToken: signAccessToken(user),
    tokenType: 'Bearer',
    expiresIn: config.auth.jwtTtl,
    user: user.toJSON(),
  };
}
