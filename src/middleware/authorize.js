import { ForbiddenError } from '../lib/errors.js';

export function requireRole(...roles) {
  return function checkRole(req, _res, next) {
    if (!roles.includes(req.user?.role)) {
      throw new ForbiddenError();
    }
    next();
  };
}

export function requirePlatformAdmin(req, _res, next) {
  if (!req.user?.isPlatformAdmin) {
    throw new ForbiddenError();
  }
  next();
}
