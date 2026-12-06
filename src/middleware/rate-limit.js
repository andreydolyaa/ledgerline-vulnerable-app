import { rateLimit } from 'express-rate-limit';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

function limiter(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res, _next, { statusCode }) => {
      res.status(statusCode).json({
        error: { code: 'rate_limited', message: 'Too many requests. Try again later.' },
      });
    },
    ...options,
  });
}

export const apiLimiter = limiter({ windowMs: FIFTEEN_MINUTES, limit: 600 });

export const loginLimiter = limiter({
  windowMs: FIFTEEN_MINUTES,
  limit: 5,
  keyGenerator: (req) => `login:${req.body?.email}`,
});

export const passwordResetLimiter = limiter({ windowMs: ONE_HOUR, limit: 10 });
