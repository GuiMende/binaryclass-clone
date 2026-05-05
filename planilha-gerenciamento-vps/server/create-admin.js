import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { pool } from './db.js';

dotenv.config();

const {
  ADMIN_EMAIL = 'admin@example.com',
  ADMIN_PASSWORD = 'admin123',
} = process.env;

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('ADMIN_EMAIL e ADMIN_PASSWORD devem estar definidos no .env');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [ADMIN_EMAIL]);
  let userId;

  if (rows.length) {
    userId = rows[0].id;
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    console.log(`Senha do admin atualizada para ${ADMIN_EMAIL}`);
  } else {
    userId = randomUUID();
    await pool.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [userId, ADMIN_EMAIL, passwordHash]);
    console.log(`Admin criado: ${ADMIN_EMAIL}`);
  }

  // Garante que exista um registro de settings para o usuário
  await pool.query(
    `INSERT INTO user_settings (user_id)
     VALUES (?)
     ON DUPLICATE KEY UPDATE user_id = user_id`,
    [userId]
  );

  console.log('Admin pronto para login.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Erro ao criar admin:', err?.message || err);
  if (err?.stack) console.error(err.stack);
  process.exit(1);
});
