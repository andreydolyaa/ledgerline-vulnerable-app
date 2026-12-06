import multer from 'multer';
import { AppError } from '../lib/errors.js';

export function notFound(_req, res) {
  res.status(404).json({ error: { code: 'not_found', message: 'Route not found' } });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details && { details: err.details }) },
    });
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: { code: 'invalid_upload', message: err.message } });
  }

  // Errors raised by Express body parsers carry a client-safe status.
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: { code: 'bad_request', message: err.message } });
  }

  req.log.error({ err }, 'Unhandled error');
  res.status(500).json({ error: { code: 'internal_error', message: err.message } });
}
