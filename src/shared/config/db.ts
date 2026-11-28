import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const {
  DB_HOST,
  DB_PORT,
  DB_NAME,
  DB_USER,
  DB_PASSWORD,
  DB_SSL,
  DB_CONNECT_TIMEOUT_MS,
} = process.env;

if (!DB_HOST || !DB_PORT || !DB_NAME || !DB_USER || !DB_PASSWORD) {
  throw new Error('Variáveis de banco de dados não configuradas corretamente.');
}

const port = Number(DB_PORT);
if (Number.isNaN(port) || port <= 0) {
  throw new Error('DB_PORT inválida.');
}

const connectionTimeoutMillis = Number(DB_CONNECT_TIMEOUT_MS || 20000);

export const pool = new Pool({
  host: DB_HOST,
  port,
  database: DB_NAME,
  user: DB_USER,
  password: DB_PASSWORD,
  ssl: DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: Number.isNaN(connectionTimeoutMillis)
    ? 20000
    : connectionTimeoutMillis,
});
