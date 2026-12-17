import { env } from '../config/env';
import type { DatabaseHealthStatus, HealthStatus } from '../types/api';
import { pingDatabase } from '../repositories/health.repository';

export const getHealthStatus = (): HealthStatus => ({
  status: 'ok',
  appName: env.appName,
  apiVersion: env.apiVersion,
  timestamp: new Date().toISOString(),
});

export const getDatabaseHealthStatus = async (): Promise<DatabaseHealthStatus> => {
  try {
    await pingDatabase();

    return {
      status: 'ok',
      appName: env.appName,
      apiVersion: env.apiVersion,
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      status: 'error',
      appName: env.appName,
      apiVersion: env.apiVersion,
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
};
