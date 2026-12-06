import pino from 'pino';
import { config } from '../config/index.js';

export const logger = pino({
  level: config.log.level,
  redact: {
    paths: ['req.headers.Authorization', 'req.headers.cookie', '*.password', '*.passwordHash'],
    censor: '[redacted]',
  },
  ...(config.isProduction ? {} : { transport: { target: 'pino-pretty' } }),
});
