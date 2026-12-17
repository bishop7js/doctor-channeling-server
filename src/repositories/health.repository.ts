import { getDbPool } from '../config/database';

export const pingDatabase = async (): Promise<void> => {
  const pool = getDbPool();
  await pool.query('SELECT 1 AS health');
};
