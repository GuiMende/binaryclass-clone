import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { randomUUID } from 'crypto';
import { pool } from './db.js';

dotenv.config();

const {
  PORT = 4000,
  JWT_SECRET = 'change-me',
  CORS_ORIGIN = 'http://localhost:5173',
} = process.env;

const app = express();
app.use(cors({ origin: CORS_ORIGIN.split(',').map((o) => o.trim()), credentials: false }));
app.use(express.json());

const defaultSettings = {
  dailyTargetProfit: 0,
  dailyMaxLoss: 0,
  dailyMaxOperations: 0,
  weeklyTargetProfit: 0,
  weeklyMaxLoss: 0,
  weeklyMaxOperations: 0,
  monthlyTargetProfit: 0,
  monthlyMaxLoss: 0,
  monthlyMaxOperations: 0,
  defaultEntryAmount: 0,
  enableMartingale: false,
  martingaleMultiplier: 2,
  maxMartingaleLevel: 3,
};

function toSettingsResponse(row) {
  if (!row) return defaultSettings;
  return {
    dailyTargetProfit: Number(row.daily_target_profit ?? defaultSettings.dailyTargetProfit),
    dailyMaxLoss: Number(row.daily_max_loss ?? defaultSettings.dailyMaxLoss),
    dailyMaxOperations: Number(row.daily_max_operations ?? defaultSettings.dailyMaxOperations),
    weeklyTargetProfit: Number(row.weekly_target_profit ?? defaultSettings.weeklyTargetProfit),
    weeklyMaxLoss: Number(row.weekly_max_loss ?? defaultSettings.weeklyMaxLoss),
    weeklyMaxOperations: Number(row.weekly_max_operations ?? defaultSettings.weeklyMaxOperations),
    monthlyTargetProfit: Number(row.monthly_target_profit ?? defaultSettings.monthlyTargetProfit),
    monthlyMaxLoss: Number(row.monthly_max_loss ?? defaultSettings.monthlyMaxLoss),
    monthlyMaxOperations: Number(row.monthly_max_operations ?? defaultSettings.monthlyMaxOperations),
    defaultEntryAmount: Number(row.default_entry_amount ?? defaultSettings.defaultEntryAmount),
    enableMartingale: Boolean(row.enable_martingale ?? defaultSettings.enableMartingale),
    martingaleMultiplier: Number(row.martingale_multiplier ?? defaultSettings.martingaleMultiplier),
    maxMartingaleLevel: Number(row.max_martingale_level ?? defaultSettings.maxMartingaleLevel),
  };
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email e senha são obrigatórios' });

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) return res.status(409).json({ error: 'Email já cadastrado' });

    const passwordHash = await bcrypt.hash(password, 10);
    const id = randomUUID();
    await pool.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [id, email, passwordHash]);

    const token = generateToken({ id, email });
    res.json({ token, user: { id, email } });
  } catch (err) {
    console.error('Register error', err);
    res.status(500).json({ error: 'Erro ao registrar usuário' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email e senha são obrigatórios' });

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) return res.status(401).json({ error: 'Credenciais inválidas' });

    const token = generateToken({ id: user.id, email: user.email });
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('Login error', err);
    res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, email FROM users WHERE id = ?', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    res.json({ user });
  } catch (err) {
    console.error('Me error', err);
    res.status(500).json({ error: 'Erro ao carregar usuário' });
  }
});

app.get('/api/settings', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM user_settings WHERE user_id = ?', [req.user.id]);
    res.json({ settings: toSettingsResponse(rows[0]) });
  } catch (err) {
    console.error('Settings fetch error', err);
    res.status(500).json({ error: 'Erro ao carregar configurações' });
  }
});

app.post('/api/settings', authMiddleware, async (req, res) => {
  const s = { ...defaultSettings, ...req.body };
  try {
    await pool.query(
      `INSERT INTO user_settings (
        user_id, daily_target_profit, daily_max_loss, daily_max_operations,
        weekly_target_profit, weekly_max_loss, weekly_max_operations,
        monthly_target_profit, monthly_max_loss, monthly_max_operations,
        default_entry_amount, enable_martingale, martingale_multiplier, max_martingale_level
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        daily_target_profit = VALUES(daily_target_profit),
        daily_max_loss = VALUES(daily_max_loss),
        daily_max_operations = VALUES(daily_max_operations),
        weekly_target_profit = VALUES(weekly_target_profit),
        weekly_max_loss = VALUES(weekly_max_loss),
        weekly_max_operations = VALUES(weekly_max_operations),
        monthly_target_profit = VALUES(monthly_target_profit),
        monthly_max_loss = VALUES(monthly_max_loss),
        monthly_max_operations = VALUES(monthly_max_operations),
        default_entry_amount = VALUES(default_entry_amount),
        enable_martingale = VALUES(enable_martingale),
        martingale_multiplier = VALUES(martingale_multiplier),
        max_martingale_level = VALUES(max_martingale_level)
      `,
      [
        req.user.id,
        s.dailyTargetProfit,
        s.dailyMaxLoss,
        s.dailyMaxOperations,
        s.weeklyTargetProfit,
        s.weeklyMaxLoss,
        s.weeklyMaxOperations,
        s.monthlyTargetProfit,
        s.monthlyMaxLoss,
        s.monthlyMaxOperations,
        s.defaultEntryAmount,
        s.enableMartingale ? 1 : 0,
        s.martingaleMultiplier,
        s.maxMartingaleLevel,
      ]
    );
    res.json({ message: 'Configurações salvas' });
  } catch (err) {
    console.error('Settings save error', err);
    res.status(500).json({ error: 'Erro ao salvar configurações' });
  }
});

app.get('/api/operations', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, type, amount, result, created_at AS createdAt FROM operations WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ operations: rows });
  } catch (err) {
    console.error('Operations fetch error', err);
    res.status(500).json({ error: 'Erro ao carregar operações' });
  }
});

app.post('/api/operations', authMiddleware, async (req, res) => {
  const { type, amount, result } = req.body;
  if (!type || amount === undefined || result === undefined) {
    return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
  }
  if (!['CALL', 'PUT'].includes(type)) return res.status(400).json({ error: 'Tipo inválido' });

  try {
    const id = randomUUID();
    await pool.query(
      'INSERT INTO operations (id, user_id, type, amount, result) VALUES (?, ?, ?, ?, ?)',
      [id, req.user.id, type, amount, result]
    );
    res.status(201).json({ message: 'Operação registrada', id });
  } catch (err) {
    console.error('Operation save error', err);
    res.status(500).json({ error: 'Erro ao registrar operação' });
  }
});

app.put('/api/operations/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  const { type, amount, result } = req.body;
  if (!type || amount === undefined || result === undefined) {
    return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
  }
  if (!['CALL', 'PUT'].includes(type)) return res.status(400).json({ error: 'Tipo inválido' });

  try {
    const [resultQuery] = await pool.query(
      'UPDATE operations SET type = ?, amount = ?, result = ? WHERE id = ? AND user_id = ?',
      [type, amount, result, id, req.user.id]
    );

    if (resultQuery.affectedRows === 0) {
      return res.status(404).json({ error: 'Operação não encontrada' });
    }

    res.json({ message: 'Operação atualizada' });
  } catch (err) {
    console.error('Operation update error', err);
    res.status(500).json({ error: 'Erro ao atualizar operação' });
  }
});

app.delete('/api/operations/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  try {
    const [resultQuery] = await pool.query(
      'DELETE FROM operations WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );

    if (resultQuery.affectedRows === 0) {
      return res.status(404).json({ error: 'Operação não encontrada' });
    }

    res.json({ message: 'Operação removida' });
  } catch (err) {
    console.error('Operation delete error', err);
    res.status(500).json({ error: 'Erro ao remover operação' });
  }
});

app.get('/api/goals/daily', authMiddleware, async (req, res) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const [settingsRows] = await pool.query('SELECT * FROM user_settings WHERE user_id = ?', [req.user.id]);
    const settings = toSettingsResponse(settingsRows[0]);

    const [opsRows] = await pool.query(
      'SELECT result, created_at FROM operations WHERE user_id = ? AND created_at >= ? AND created_at < ? ORDER BY created_at DESC',
      [req.user.id, start, end]
    );

    const currentProfit = opsRows.filter((o) => Number(o.result) > 0).reduce((sum, o) => sum + Number(o.result), 0);
    const currentLoss = Math.abs(
      opsRows.filter((o) => Number(o.result) < 0).reduce((sum, o) => sum + Number(o.result), 0)
    );
    const operationsCount = opsRows.length;

    res.json({
      dailyGoal: {
        targetProfit: settings.dailyTargetProfit,
        maxLoss: settings.dailyMaxLoss,
        maxOperations: settings.dailyMaxOperations,
        currentProfit,
        currentLoss,
        operationsCount,
      },
    });
  } catch (err) {
    console.error('Daily goals error', err);
    res.status(500).json({ error: 'Erro ao carregar metas' });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
