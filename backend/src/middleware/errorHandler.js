import HttpError from '../errors/HttpError.js';

function errorCode(error, status) {
  if (typeof error?.code === 'string' && /^[A-Z_]+$/.test(error.code)) return error.code;
  if (status === 400) return 'VALIDATION_ERROR';
  if (status === 401) return 'AUTHENTICATION_REQUIRED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  return 'INTERNAL_ERROR';
}

export function notFoundHandler(_request, _response, next) {
  next(new HttpError(404, 'Route not found'));
}

export function errorHandler(error, _request, response, _next) {
  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON', details: null },
      message: 'Request body must contain valid JSON',
    });
  }

  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) {
    console.error(error);
  }

  const message = status >= 500 ? 'Internal server error' : error.message;
  return response.status(status).json({
    error: { code: errorCode(error, status), message, details: error instanceof HttpError ? error.details ?? null : null },
    // Kept temporarily for clients built against the first API iteration.
    message,
  });
}
