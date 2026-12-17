import mysql, { Pool } from 'mysql2/promise';

import { env } from './env';

let pool: Pool | null = null;

export const getDbPool = (): Pool => {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: env.db.connectionLimit,
      queueLimit: 0,
    });
  }

  return pool;
};

export const testDatabaseConnection = async (): Promise<boolean> => {
  const dbPool = getDbPool();
  const connection = await dbPool.getConnection();

  try {
    await connection.query('SELECT 1');
    return true;
  } finally {
    connection.release();
  }
};

export const closeDatabasePool = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = null;
  }
};
