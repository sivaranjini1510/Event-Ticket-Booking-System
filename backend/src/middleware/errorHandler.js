import HttpError from '../errors/HttpError.js';

export function notFoundHandler(_request, _response, next) {
  next(new HttpError(404, 'Route not found'));
}

export function errorHandler(error, _request, response, _next) {
  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must contain valid JSON' });
  }

  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) {
    console.error(error);
  }

  return response.status(status).json({
    message: status >= 500 ? 'Internal server error' : error.message,
  });
}
