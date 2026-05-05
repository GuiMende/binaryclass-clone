"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminPool = void 0;
exports.createAdminDatabaseIfNeeded = createAdminDatabaseIfNeeded;
const promise_1 = __importDefault(require("mysql2/promise"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const config_1 = require("./config");
exports.adminPool = promise_1.default.createPool({
    host: config_1.env.adminDb.host,
    port: config_1.env.adminDb.port,
    user: config_1.env.adminDb.user,
    password: config_1.env.adminDb.password,
    database: config_1.env.adminDb.database,
    waitForConnections: true,
    connectionLimit: 10
});
async function createAdminDatabaseIfNeeded() {
    const connection = await promise_1.default.createConnection({
        host: config_1.env.adminDb.host,
        port: config_1.env.adminDb.port,
        user: config_1.env.adminDb.user,
        password: config_1.env.adminDb.password
    });
    try {
        try {
            await connection.query(`CREATE DATABASE IF NOT EXISTS \`${config_1.env.adminDb.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        }
        catch (err) {
            console.warn("Aviso: não consegui criar database admin, seguindo se já existir.", err);
        }
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.adminDb.database}\`.admins (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        email VARCHAR(190) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(32) NOT NULL DEFAULT 'admin',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_admins_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.adminDb.database}\`.admin_products (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        title VARCHAR(190) NOT NULL,
        description TEXT NULL,
        banner_url VARCHAR(500) NULL,
        is_course TINYINT(1) NOT NULL DEFAULT 0,
        is_mentoria TINYINT(1) NOT NULL DEFAULT 0,
        is_offer TINYINT(1) NOT NULL DEFAULT 1,
        offer_id VARCHAR(190) NOT NULL,
        checkout_url VARCHAR(500) NULL,
        product_url VARCHAR(500) NULL,
        requires_external_signup TINYINT(1) NOT NULL DEFAULT 0,
        external_signup_url VARCHAR(500) NULL,
        open_mode VARCHAR(16) NOT NULL DEFAULT 'same',
        checkout_open_mode VARCHAR(16) NOT NULL DEFAULT 'same',
        is_global TINYINT(1) NOT NULL DEFAULT 0,
        linked_offer_ids TEXT NULL,
        additional_offer_ids TEXT NULL,
        hide_offer_ids TEXT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_admin_products_offer (offer_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.adminDb.database}\`.admin_course_modules (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        course_product_id BIGINT UNSIGNED NOT NULL,
        title VARCHAR(190) NOT NULL,
        cover_url VARCHAR(500) NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_course_product (course_product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        await connection.query(`CREATE TABLE IF NOT EXISTS \`${config_1.env.adminDb.database}\`.admin_course_lessons (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        module_id BIGINT UNSIGNED NOT NULL,
        title VARCHAR(190) NOT NULL,
        description TEXT NULL,
        video_url VARCHAR(500) NOT NULL,
        thumbnail_url VARCHAR(500) NULL,
        materials_json TEXT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_module (module_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_course_modules
          ADD CONSTRAINT fk_course_modules_product
          FOREIGN KEY (course_product_id) REFERENCES \`${config_1.env.adminDb.database}\`.admin_products(id)
          ON DELETE CASCADE`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_KEYNAME" && error?.code !== "ER_FK_DUP_NAME" && error?.code !== "ER_CANT_CREATE_TABLE") {
                console.warn("Não consegui adicionar FK em admin_course_modules", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_course_lessons
          ADD CONSTRAINT fk_course_lessons_module
          FOREIGN KEY (module_id) REFERENCES \`${config_1.env.adminDb.database}\`.admin_course_modules(id)
          ON DELETE CASCADE`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_KEYNAME" && error?.code !== "ER_FK_DUP_NAME" && error?.code !== "ER_CANT_CREATE_TABLE") {
                console.warn("Não consegui adicionar FK em admin_course_lessons", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN product_url VARCHAR(500) NULL AFTER checkout_url`);
            await connection.query(`UPDATE \`${config_1.env.adminDb.database}\`.admin_products SET product_url = checkout_url WHERE product_url IS NULL`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui ajustar coluna product_url em admin_products", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN requires_external_signup TINYINT(1) NOT NULL DEFAULT 0 AFTER product_url`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna requires_external_signup", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN external_signup_url VARCHAR(500) NULL AFTER requires_external_signup`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna external_signup_url", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN open_mode VARCHAR(16) NOT NULL DEFAULT 'same' AFTER external_signup_url`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna open_mode", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN checkout_open_mode VARCHAR(16) NOT NULL DEFAULT 'same' AFTER open_mode`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna checkout_open_mode", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN is_offer TINYINT(1) NOT NULL DEFAULT 1 AFTER is_mentoria`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna is_offer", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products MODIFY checkout_url VARCHAR(500) NULL`);
        }
        catch (error) {
            console.warn("Não consegui ajustar coluna checkout_url", error);
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN is_global TINYINT(1) NOT NULL DEFAULT 0 AFTER product_url`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna is_global", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN linked_offer_ids TEXT NULL AFTER is_global`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna linked_offer_ids", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN additional_offer_ids TEXT NULL AFTER linked_offer_ids`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna additional_offer_ids", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN hide_offer_ids TEXT NULL AFTER additional_offer_ids`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna hide_offer_ids", error);
            }
        }
        try {
            await connection.query(`ALTER TABLE \`${config_1.env.adminDb.database}\`.admin_products ADD COLUMN sort_order INT NOT NULL DEFAULT 0 AFTER is_active`);
        }
        catch (error) {
            if (error?.code !== "ER_DUP_FIELDNAME") {
                console.warn("Não consegui adicionar coluna sort_order", error);
            }
        }
        if (config_1.env.seedAdminEmail && config_1.env.seedAdminPassword) {
            const hashed = await bcryptjs_1.default.hash(config_1.env.seedAdminPassword, 10);
            await connection.query(`INSERT INTO \`${config_1.env.adminDb.database}\`.admins (email, password_hash, role)
         VALUES (?, ?, 'admin')
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`, [config_1.env.seedAdminEmail, hashed]);
        }
    }
    finally {
        await connection.end();
    }
}
