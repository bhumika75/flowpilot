export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Central error handler: every route throws ApiError, nothing leaks stack traces.
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // Zod validation errors (v4 exposes `issues`)
  if (err?.name === 'ZodError') {
    return res.status(400).json({ error: 'Validation failed', details: err.issues });
  }
  // Middleware errors that already carry an HTTP status (body-parser JSON
  // parse errors, express-rate-limit, etc.) must keep their own status.
  const status = Number(err?.statusCode || err?.status);
  if (status >= 400 && status < 500) {
    const message = err.type === 'entity.parse.failed' ? 'Invalid JSON in request body' : err.message;
    return res.status(status).json({ error: message });
  }
  console.error('[unhandled]', err);
  // Temporarily include the real message to debug production issues.
  res.status(500).json({ error: 'Internal server error', debug: err?.message });
}
