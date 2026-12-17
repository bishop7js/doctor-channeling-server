import http from 'node:http';

import { closeDatabasePool, testDatabaseConnection } from './config/database';
import { env } from './config/env';
import { app } from './app';
import { logError, logInfo } from './utils/logger';

const server = http.createServer(app);

const startServer = async (): Promise<void> => {
  try {
    await testDatabaseConnection();
    logInfo('[Startup] Database connection test succeeded.');
  } catch {
    logInfo('[Startup] Database connection test failed. Server will continue and report DB health as unavailable.');
  }

  server.listen(env.serverPort, () => {
    logInfo(`[Startup] ${env.appName} server listening on port ${env.serverPort}.`);
    logInfo(`[Startup] API base path: /api/${env.apiVersion}`);
  });
};

const gracefulShutdown = async (signal: string): Promise<void> => {
  logInfo(`[Shutdown] Received ${signal}. Closing server...`);

  server.close(async () => {
    try {
      await closeDatabasePool();
      logInfo('[Shutdown] Database pool closed.');
    } catch (error) {
      logError('[Shutdown] Failed to close database pool.', error);
    } finally {
      process.exit(0);
    }
  });

  setTimeout(() => {
    logError('[Shutdown] Force exiting due to timeout.');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});

process.on('uncaughtException', (error) => {
  logError('[Process] Uncaught exception.', error);
  void gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  logError('[Process] Unhandled rejection.', reason);
});

void startServer();
