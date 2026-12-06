import { UnauthorizedError } from '../lib/errors.js';
import { User } from '../models/user.model.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';

export async function authenticate(req, _res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('Missing bearer token');
  }

  const claims = verifyAccessToken(token);
  const user = await User.findById(claims.sub).select('tenantId role tokenVersion isPlatformAdmin');
  if (!user || user.tokenVersion !== claims.ver) {
    throw new UnauthorizedError('Session is no longer valid');
  }

  req.user = {
    id: user.id,
    tenantId: user.tenantId.toString(),
    role: user.role,
    isPlatformAdmin: user.isPlatformAdmin,
  };
  next();
}
