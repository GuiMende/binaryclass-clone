import mysql from "mysql2/promise";
import { env } from "./config";

export const planilhaPool = mysql.createPool({
  host: env.planilhaDb.host,
  port: env.planilhaDb.port,
  user: env.planilhaDb.user,
  password: env.planilhaDb.password,
  database: env.planilhaDb.database,
  waitForConnections: true,
  connectionLimit: 10
});

export async function createPlanilhaDatabaseIfNeeded() {
  const connection = await mysql.createConnection({
    host: env.planilhaDb.host,
    port: env.planilhaDb.port,
    user: env.planilhaDb.user,
    password: env.planilhaDb.password
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.planilhaDb.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );

    await connection.query(
      `CREATE TABLE IF NOT EXISTS \`${env.planilhaDb.database}\`.user_settings (
        user_id BIGINT UNSIGNED NOT NULL,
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
        enable_martingale TINYINT(1) DEFAULT 0,
        martingale_multiplier DECIMAL(10,2) DEFAULT 2.00,
        max_martingale_level INT DEFAULT 3,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    await connection.query(
      `CREATE TABLE IF NOT EXISTS \`${env.planilhaDb.database}\`.operations (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id BIGINT UNSIGNED NOT NULL,
        type ENUM('CALL', 'PUT') NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        result DECIMAL(10,2) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        INDEX idx_operations_user (user_id),
        INDEX idx_operations_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    console.log("✅ Planilha database and tables ready");
  } catch (error) {
    console.warn("Aviso: erro ao criar database da planilha", error);
  } finally {
    await connection.end();
  }
}
