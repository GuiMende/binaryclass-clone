import mysql from "mysql2/promise";
import { env } from "./config";

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10
});

export async function createDatabaseIfNeeded() {
  // Conecta sem escolher database para criar caso não exista.
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    // Cria tabela de usuários simples para logins por documento e auditoria dos webhooks.
    await connection.query(
      `CREATE TABLE IF NOT EXISTS \`${env.db.database}\`.users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        document VARCHAR(32) NOT NULL,
        name VARCHAR(190) NULL,
        email VARCHAR(190) NULL,
        phone_number VARCHAR(40) NULL,
        status VARCHAR(64) NULL,
        webhook_created_at DATETIME NULL,
        offer_ids JSON NULL,
        external_signup_completed JSON NULL,
        utm_src VARCHAR(190) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_document (document),
        INDEX idx_users_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    try {
      await connection.query(
        `ALTER TABLE \`${env.db.database}\`.users ADD COLUMN external_signup_completed JSON NULL AFTER offer_ids`
      );
    } catch (error: any) {
      if (error?.code !== "ER_DUP_FIELDNAME") {
        console.warn("Não consegui adicionar coluna external_signup_completed", error);
      }
    }

    // Tabela de progresso de aulas assistidas
    await connection.query(
      `CREATE TABLE IF NOT EXISTS \`${env.db.database}\`.lesson_progress (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id BIGINT UNSIGNED NOT NULL,
        lesson_id BIGINT UNSIGNED NOT NULL,
        watched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_user_lesson (user_id, lesson_id),
        KEY idx_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
  } finally {
    await connection.end();
  }
}

export async function ensureDatabaseConnection() {
  let connection: mysql.PoolConnection | null = null;
  try {
    connection = await pool.getConnection();
    await connection.ping();
    return true;
  } catch (error) {
    console.warn("Aviso: não foi possível conectar ao MySQL no momento.", error);
    return false;
  } finally {
    connection?.release();
  }
}

export interface UpsertUserPayload {
  document: string;
  name?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  status?: string | null;
  webhookCreatedAt?: string | null;
  offerIds?: string[];
  externalSignupCompleted?: string[];
  utmSrc?: string | null;
}

const parseJsonList = (raw?: string | null) => {
  if (!raw) return [] as string[];
  if (Array.isArray(raw)) return raw as unknown as string[];
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as string[];
  }
};

const mergeUniqueValues = (...groups: Array<string[] | undefined>) =>
  Array.from(
    new Set(
      groups
        .flatMap((group) => group ?? [])
        .map((value) => String(value ?? "").trim())
        .filter(Boolean)
    )
  );

export async function upsertUser(payload: UpsertUserPayload) {
  const {
    document,
    name = null,
    email = null,
    phoneNumber = null,
    status = null,
    webhookCreatedAt = null,
    offerIds = [],
    utmSrc = null
  } = payload;

  if (!document) {
    throw new Error("Documento obrigatório para criar/atualizar usuário");
  }

  const currentUser = await findUserByDocument(document);
  const mergedOfferIds = mergeUniqueValues(parseJsonList(currentUser?.offer_ids), offerIds);
  const offerIdsJson = mergedOfferIds.length ? JSON.stringify(mergedOfferIds) : null;
  const nextName = name ?? currentUser?.name ?? null;
  const nextEmail = email ?? currentUser?.email ?? null;
  const nextPhoneNumber = phoneNumber ?? currentUser?.phone_number ?? null;
  const nextStatus = status ?? currentUser?.status ?? null;
  const nextWebhookCreatedAt = webhookCreatedAt ?? currentUser?.webhook_created_at ?? null;
  const nextUtmSrc = utmSrc ?? currentUser?.utm_src ?? null;

  await pool.query(
    `INSERT INTO users (document, name, email, phone_number, status, webhook_created_at, offer_ids, utm_src)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       email = VALUES(email),
       phone_number = VALUES(phone_number),
       status = VALUES(status),
       webhook_created_at = VALUES(webhook_created_at),
       offer_ids = VALUES(offer_ids),
       utm_src = VALUES(utm_src),
       updated_at = CURRENT_TIMESTAMP`,
    [document, nextName, nextEmail, nextPhoneNumber, nextStatus, nextWebhookCreatedAt, offerIdsJson, nextUtmSrc]
  );
}

export interface UserRecord {
  id: number;
  document: string;
  name: string | null;
  email: string | null;
  phone_number: string | null;
  status: string | null;
  webhook_created_at: Date | null;
  offer_ids: string | null;
  external_signup_completed: string | null;
  utm_src: string | null;
}

export async function findUserByDocument(document: string): Promise<UserRecord | null> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM users WHERE document = ? LIMIT 1", [document]);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows[0] as unknown as UserRecord;
}

export async function findUserById(id: number): Promise<UserRecord | null> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM users WHERE id = ? LIMIT 1", [id]);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows[0] as unknown as UserRecord;
}

export async function markExternalSignupCompleted(userId: number, offerId: string) {
  const user = await findUserById(userId);
  if (!user) return;
  const current = parseJsonList(user.external_signup_completed);
  if (current.includes(offerId)) return;
  const next = Array.from(new Set([...current, offerId]));
  await pool.query(
    "UPDATE users SET external_signup_completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [JSON.stringify(next), userId]
  );
}

export async function listExternalSignupCompleted(userId: number) {
  const user = await findUserById(userId);
  if (!user) return [] as string[];
  return parseJsonList(user.external_signup_completed);
}

export async function listUsers(): Promise<UserRecord[]> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM users ORDER BY created_at DESC");
  return rows as unknown as UserRecord[];
}

export async function updateUserByDocument(document: string, data: Partial<UpsertUserPayload>) {
  const hasOfferIds = data.offerIds !== undefined;
  const offerIdsJson = hasOfferIds ? JSON.stringify(data.offerIds) : null;
  const hasExternalSignupCompleted = data.externalSignupCompleted !== undefined;
  const externalSignupCompletedJson = hasExternalSignupCompleted
    ? JSON.stringify(data.externalSignupCompleted)
    : null;
  await pool.query(
    `UPDATE users SET
      name = COALESCE(?, name),
      email = COALESCE(?, email),
      phone_number = COALESCE(?, phone_number),
      status = COALESCE(?, status),
      webhook_created_at = COALESCE(?, webhook_created_at),
      offer_ids = CASE WHEN ? = 1 THEN ? ELSE offer_ids END,
      external_signup_completed = CASE WHEN ? = 1 THEN ? ELSE external_signup_completed END,
      utm_src = COALESCE(?, utm_src),
      updated_at = CURRENT_TIMESTAMP
     WHERE document = ?`,
    [
      data.name ?? null,
      data.email ?? null,
      data.phoneNumber ?? null,
      data.status ?? null,
      data.webhookCreatedAt ?? null,
      hasOfferIds ? 1 : 0,
      offerIdsJson,
      hasExternalSignupCompleted ? 1 : 0,
      externalSignupCompletedJson,
      data.utmSrc ?? null,
      document
    ]
  );
}

export async function deleteUserByDocument(document: string) {
  await pool.query("DELETE FROM users WHERE document = ?", [document]);
}

export async function markLessonWatched(userId: number, lessonId: number) {
  await pool.query(
    `INSERT IGNORE INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)`,
    [userId, lessonId]
  );
}

export async function getUserWatchedLessonIds(userId: number): Promise<number[]> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT lesson_id FROM lesson_progress WHERE user_id = ?",
    [userId]
  );
  return rows.map((r) => Number(r.lesson_id));
}
