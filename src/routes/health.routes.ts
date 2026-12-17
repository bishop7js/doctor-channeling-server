import { Router } from 'express';

import {
  databaseHealthCheckController,
  healthCheckController,
} from '../controllers/health.controller';
import { asyncHandler } from '../utils/async-handler';

export const healthRouter = Router();

healthRouter.get('/health', healthCheckController);
healthRouter.get('/health/database', asyncHandler(databaseHealthCheckController));
