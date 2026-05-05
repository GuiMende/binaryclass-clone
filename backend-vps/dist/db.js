"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.createDatabaseIfNeeded = createDatabaseIfNeeded;
exports.ensureDatabaseConnection = ensureDatabaseConnection;
exports.upsertUser = upsertUser;
exports.findUserByDocument = findUserByDocument;
exports.findUserById = findUserById;
exports.markExternalSignupCompleted = markExternalSignupCompleted;
exports.listExternalSignupCompleted = listExternalSignupCompleted;
exports.listUsers = listUsers;
exports.updateUserByDocument = updateUserByDocument;
exports.deleteUserByDocument = deleteUserByDocument;
exports.markLessonWatched = markLessonWatched;
exports.getUserWatchedLessonIds = getUserWatchedLessonIds;
const promise_1 = __importDefault(require("mysql2/promise"));
const config_1 = require("./config");
exports.pool = promise_1.default.createPool({
    host: config_1.env.db.host,
    port: config_1.env.db.port,
    user: config_1.env.db.user,
    password: config_1.env.db.password,
    database: config_1.env.db.database,
    waitForConnections: true,
    connectionLimit: 10
});
async function createDatabaseIfNeeded() {
    // Conecta sem escolher database para criar caso não exista.
    const connection = await promise_1.default.createConnection({
        host: config_1.env.db.host,
        port: config_1.env.db.port,
        user: config_1.env.db.user,
        password: config_1.env.db.password
    });
    try {
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${config_1.env.db.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        // Cria tabela de usuários simples para logins por documento e auditoria dos webhooks.
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.db.database}\`.users (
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.db.database}\`.users ADD COLUMN external_signup_completed JSON NULL AFTER offer_ids`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna external_signup_completed", error);
            }
        }
        // Tabela de progresso de aulas assistidas
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.db.database}\`.lesson_progress (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id BIGINT UNSIGNED NOT NULL,
        lesson_id BIGINT UNSIGNED NOT NULL,
        watched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_user_lesson (user_id, lesson_id),
        KEY idx_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    }
    finally {
        await connection.end();
    }
}
async function ensureDatabaseConnection() {
    let connection = null;
    try {
        connection = await exports.pool.getConnection();
        await connection.ping();
        return true;
    }
    catch (error) {
        console.warn("Aviso: não foi possível conectar ao MySQL no momento.", error);
        return false;
    }
    finally {
        connection?.release();
    }
}
const parseJsonList = (raw) => {
    if (!raw)
        return [];
    if (Array.isArray(raw))
        return raw;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
};
const mergeUniqueValues = (...groups) => Array.from(new Set(groups
    .flatMap((group) => group ?? [])
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)));
async function upsertUser(payload) {
    const { document, name = null, email = null, phoneNumber = null, status = null, webhookCreatedAt = null, offerIds = [], utmSrc = null } = payload;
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
    await exports.pool.query(`INSERT INTO users (document, name, email, phone_number, status, webhook_created_at, offer_ids, utm_src)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       email = VALUES(email),
       phone_number = VALUES(phone_number),
       status = VALUES(status),
       webhook_created_at = VALUES(webhook_created_at),
       offer_ids = VALUES(offer_ids),
       utm_src = VALUES(utm_src),
       updated_at = CURRENT_TIMESTAMP`, [document, nextName, nextEmail, nextPhoneNumber, nextStatus, nextWebhookCreatedAt, offerIdsJson, nextUtmSrc]);
}
async function findUserByDocument(document) {
    const [rows] = await exports.pool.query("SELECT * FROM users WHERE document = ? LIMIT 1", [document]);
    if (!Array.isArray(rows) || rows.length === 0)
        return null;
    return rows[0];
}
async function findUserById(id) {
    const [rows] = await exports.pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [id]);
    if (!Array.isArray(rows) || rows.length === 0)
        return null;
    return rows[0];
}
async function markExternalSignupCompleted(userId, offerId) {
    const user = await findUserById(userId);
    if (!user)
        return;
    const current = parseJsonList(user.external_signup_completed);
    if (current.includes(offerId))
        return;
    const next = Array.from(new Set([...current, offerId]));
    await exports.pool.query("UPDATE users SET external_signup_completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [JSON.stringify(next), userId]);
}
async function listExternalSignupCompleted(userId) {
    const user = await findUserById(userId);
    if (!user)
        return [];
    return parseJsonList(user.external_signup_completed);
}
async function listUsers() {
    const [rows] = await exports.pool.query("SELECT * FROM users ORDER BY created_at DESC");
    return rows;
}
async function updateUserByDocument(document, data) {
    const hasOfferIds = data.offerIds !== undefined;
    const offerIdsJson = hasOfferIds ? JSON.stringify(data.offerIds) : null;
    const hasExternalSignupCompleted = data.externalSignupCompleted !== undefined;
    const externalSignupCompletedJson = hasExternalSignupCompleted
        ? JSON.stringify(data.externalSignupCompleted)
        : null;
    await exports.pool.query(`UPDATE users SET
      name = COALESCE(?, name),
      email = COALESCE(?, email),
      phone_number = COALESCE(?, phone_number),
      status = COALESCE(?, status),
      webhook_created_at = COALESCE(?, webhook_created_at),
      offer_ids = CASE WHEN ? = 1 THEN ? ELSE offer_ids END,
      external_signup_completed = CASE WHEN ? = 1 THEN ? ELSE external_signup_completed END,
      utm_src = COALESCE(?, utm_src),
      updated_at = CURRENT_TIMESTAMP
     WHERE document = ?`, [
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
    ]);
}
async function deleteUserByDocument(document) {
    await exports.pool.query("DELETE FROM users WHERE document = ?", [document]);
}
async function markLessonWatched(userId, lessonId) {
    await exports.pool.query(`INSERT IGNORE INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)`, [userId, lessonId]);
}
async function getUserWatchedLessonIds(userId) {
    const [rows] = await exports.pool.query("SELECT lesson_id FROM lesson_progress WHERE user_id = ?", [userId]);
    return rows.map((r) => Number(r.lesson_id));
}
