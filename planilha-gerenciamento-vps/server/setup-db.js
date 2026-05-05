import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const {
  DB_HOST = 'localhost',
  DB_PORT = '3306',
  DB_USER = 'root',
  DB_PASSWORD = '',
  DB_NAME = 'orion_trader',
} = process.env;

async function setup() {
  const baseConfig = { host: DB_HOST, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD };
  const connection = await mysql.createConnection(baseConfig);

  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  await connection.query(`USE \`${DB_NAME}\`;`);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id CHAR(36) PRIMARY KEY,
      daily_target_profit DECIMAL(10,2) DEFAULT 100.00,
      daily_max_loss DECIMAL(10,2) DEFAULT 50.00,
      daily_max_operations INT DEFAULT 15,
      weekly_target_profit DECIMAL(10,2) DEFAULT 500.00,
      weekly_max_loss DECIMAL(10,2) DEFAULT 250.00,
      weekly_max_operations INT DEFAULT 75,
      monthly_target_profit DECIMAL(10,2) DEFAULT 2000.00,
      monthly_max_loss DECIMAL(10,2) DEFAULT 1000.00,
      monthly_max_operations INT DEFAULT 300,
      default_entry_amount DECIMAL(10,2) DEFAULT 50.00,
      enable_martingale BOOLEAN DEFAULT FALSE,
      martingale_multiplier DECIMAL(10,2) DEFAULT 2.00,
      max_martingale_level INT DEFAULT 3,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS operations (
      id CHAR(36) PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      type ENUM('CALL', 'PUT') NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      result DECIMAL(10,2) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_operation_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_operations_user (user_id),
      INDEX idx_operations_created_at (created_at)
    );
  `);

  console.log('Database and tables are ready.');
  await connection.end();
}

setup().catch((err) => {
  console.error('Failed to set up database:', err.message);
  process.exit(1);
});
