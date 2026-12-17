import { Request, Response } from 'express';

import {
  getDatabaseHealthStatus,
  getHealthStatus,
} from '../services/health.service';
import type { ApiErrorResponse, ApiSuccessResponse, DatabaseHealthStatus, HealthStatus } from '../types/api';

export const healthCheckController = (
  _req: Request,
  res: Response<ApiSuccessResponse<HealthStatus>>,
): void => {
  const data = getHealthStatus();
  res.status(200).json({ success: true, data });
};

export const databaseHealthCheckController = async (
  _req: Request,
  res: Response<ApiSuccessResponse<DatabaseHealthStatus> | ApiErrorResponse>,
): Promise<void> => {
  const data = await getDatabaseHealthStatus();

  if (data.status === 'ok') {
    res.status(200).json({ success: true, data });
    return;
  }

  res.status(503).json({
    success: false,
    error: {
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database is currently unavailable.',
    },
  });
};
