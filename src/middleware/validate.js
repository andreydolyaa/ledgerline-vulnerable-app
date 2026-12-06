import { ValidationError } from '../lib/errors.js';

/**
 * Validates `{ body, query, params }` against a Zod schema and stores the parsed
 * result on `req.validated`. Only the parts declared in the schema are kept.
 */
export function validate(schema) {
  return function validateRequest(req, _res, next) {
    const result = schema.safeParse({ body: req.body, query: req.query, params: req.params });
    if (!result.success) {
      throw new ValidationError(
        result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }
    req.validated = result.data;
    next();
  };
}
