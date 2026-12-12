import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';
import HttpError from '../errors/HttpError.js';

export function authenticate(request, _response, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(request.get('authorization') ?? '');
  if (!match) {
    return next(new HttpError(401, 'Authentication required'));
  }

  try {
    const claims = jwt.verify(match[1], getJwtSecret());
    if (
      !claims
      || typeof claims !== 'object'
      || typeof claims.sub !== 'string'
      || !['USER', 'ADMIN'].includes(claims.role)
    ) {
      return next(new HttpError(401, 'Invalid or expired token'));
    }

    request.auth = { userId: claims.sub, role: claims.role };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(new HttpError(401, 'Invalid or expired token'));
    }

    return next(error);
  }
}

export function requireAdmin(request, _response, next) {
  if (request.auth?.role !== 'ADMIN') {
    return next(new HttpError(403, 'Admin access required'));
  }

  return next();
}

export function requireUser(request, _response, next) {
  if (request.auth?.role !== 'USER') {
    return next(new HttpError(403, 'User access required'));
  }

  return next();
}
