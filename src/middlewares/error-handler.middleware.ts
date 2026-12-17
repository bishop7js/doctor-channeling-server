import { NextFunction, Request, Response } from 'express';

import { isProduction } from '../config/env';
import { AppError } from '../errors/app-error';
import type { ApiErrorResponse } from '../types/api';

export const errorHandlerMiddleware = (
  err: unknown,
  _req: Request,
  res: Response<ApiErrorResponse>,
  _next: NextFunction,
): void => {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';

  if (!isProduction) {
    // eslint-disable-next-line no-console
    console.error('[ServerError]', err);
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProduction ? 'Internal server error.' : message,
    },
  });
};
