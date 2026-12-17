export type ApiSuccessResponse<T> = {
  success: true;
  data: T;
};

export type ApiErrorResponse = {
  success: false;
  error: {
    message: string;
    code?: string;
  };
};

export type HealthStatus = {
  status: 'ok';
  appName: string;
  apiVersion: string;
  timestamp: string;
};

export type DatabaseHealthStatus = {
  status: 'ok' | 'error';
  appName: string;
  apiVersion: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
};
