import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../types/errors';
import { logger } from '../utils/logger';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found.`));
}

export function createErrorHandler(nodeEnv: 'development' | 'test' | 'production') {
  return (
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
  ): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(nodeEnv !== 'production' && err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    logger.error('Unhandled server error', {
      name: err.name,
      message: err.message,
    });

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal error occurred.',
      },
    });
  };
}
