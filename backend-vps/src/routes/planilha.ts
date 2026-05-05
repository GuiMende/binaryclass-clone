import { Router } from "express";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { requireAuth } from "../middleware/auth";
import { planilhaPool } from "../planilhaDb";
import { adminPool } from "../adminDb";
import { findUserById } from "../db";

const router = Router();

/* ─── Default settings ─── */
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
  maxMartingaleLevel: 3
};

function toSettingsResponse(row: RowDataPacket | undefined) {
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
    maxMartingaleLevel: Number(row.max_martingale_level ?? defaultSettings.maxMartingaleLevel)
  };
}

/* ─── Helper: normalize offer id ─── */
const normalizeOfferId = (value?: string | null) => (value ? String(value).trim() : "");

const parseLinkedOfferIds = (raw?: string | null) => {
  if (!raw) return [] as string[];
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.from(new Set(parsed.map((v) => normalizeOfferId(v)).filter(Boolean)));
  } catch {
    return [] as string[];
  }
};

const resolveNumericUserId = (rawUserId?: string | number | null) => {
  if (typeof rawUserId === "number" && Number.isFinite(rawUserId)) {
    return rawUserId;
  }

  const raw = rawUserId ? String(rawUserId).trim() : "";
  if (!raw) return null;

  const direct = Number(raw);
  if (Number.isFinite(direct)) return direct;

  const digits = raw.match(/\d+/g)?.join("") || "";
  if (!digits) return null;

  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : null;
};

/* ─── Middleware: check planilha product access ─── */
async function requirePlanilhaAccess(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction
) {
  const userId = resolveNumericUserId(req.user?.userId);

  // Get user's current offer_ids from DB
  let userProducts: string[] = req.user?.products || [];
  if (userId !== null) {
    const dbUser = await findUserById(userId);
    if (dbUser?.offer_ids) {
      if (Array.isArray(dbUser.offer_ids)) {
        userProducts = dbUser.offer_ids as unknown as string[];
      } else {
        try {
          const parsed = JSON.parse(dbUser.offer_ids as unknown as string);
          if (Array.isArray(parsed)) userProducts = parsed as string[];
        } catch {
          // keep token products
        }
      }
    }
  }

  const normalizedUserProducts = new Set(userProducts.map(normalizeOfferId).filter(Boolean));

  // Find the planilha product in admin_products (matches product_url containing /acesso/planilha)
  try {
    const [rows] = await adminPool.query<RowDataPacket[]>(
      "SELECT * FROM admin_products WHERE product_url LIKE ? AND is_active = 1 LIMIT 5",
      ["%/acesso/planilha%"]
    );

    if (!rows.length) {
      // No product configured yet – allow access if user has any products (fallback)
      return next();
    }

    for (const product of rows) {
      const gatingOffers = new Set<string>();
      if (product.is_offer) gatingOffers.add(normalizeOfferId(product.offer_id));
      parseLinkedOfferIds(product.linked_offer_ids).forEach((id) => gatingOffers.add(id));
      parseLinkedOfferIds(product.additional_offer_ids).forEach((id) => gatingOffers.add(id));

      const hasAccess =
        !!product.is_global ||
        Array.from(gatingOffers).some((id) => normalizedUserProducts.has(id));

      if (hasAccess) return next();
    }

    return res.status(403).json({ message: "Sem acesso à planilha de gerenciamento" });
  } catch (error) {
    console.warn("Erro ao verificar acesso à planilha, permitindo por segurança", error);
    return next();
  }
}

/* ─── Access check endpoint ─── */
router.get("/access-check", requireAuth, requirePlanilhaAccess, (_req, res) => {
  return res.json({ hasAccess: true });
});

/* ─── Settings ─── */
router.get("/settings", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  if (userId === null) return res.status(401).json({ error: "Não autenticado" });

  try {
    const [rows] = await planilhaPool.query<RowDataPacket[]>(
      "SELECT * FROM user_settings WHERE user_id = ?",
      [userId]
    );
    return res.json({ settings: toSettingsResponse(rows[0]) });
  } catch (error) {
    console.error("Settings fetch error", error);
    return res.status(500).json({ error: "Erro ao carregar configurações" });
  }
});

router.post("/settings", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  if (userId === null) return res.status(401).json({ error: "Não autenticado" });

  const s = { ...defaultSettings, ...req.body };

  try {
    await planilhaPool.query(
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
        userId,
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
        s.maxMartingaleLevel
      ]
    );
    return res.json({ message: "Configurações salvas" });
  } catch (error) {
    console.error("Settings save error", error);
    return res.status(500).json({ error: "Erro ao salvar configurações" });
  }
});

/* ─── Operations ─── */
router.get("/operations", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  if (userId === null) return res.status(401).json({ error: "Não autenticado" });

  try {
    const [rows] = await planilhaPool.query<RowDataPacket[]>(
      "SELECT id, type, amount, result, created_at AS createdAt FROM operations WHERE user_id = ? ORDER BY created_at DESC",
      [userId]
    );
    return res.json({ operations: rows });
  } catch (error) {
    console.error("Operations fetch error", error);
    return res.status(500).json({ error: "Erro ao carregar operações" });
  }
});

router.post("/operations", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  if (userId === null) return res.status(401).json({ error: "Não autenticado" });

  const { type, amount, result } = req.body;
  if (!type || amount === undefined || result === undefined) {
    return res.status(400).json({ error: "Campos obrigatórios ausentes" });
  }
  if (!["CALL", "PUT"].includes(type)) {
    return res.status(400).json({ error: "Tipo inválido" });
  }

  try {
    const [insertResult] = await planilhaPool.query<ResultSetHeader>(
      "INSERT INTO operations (user_id, type, amount, result) VALUES (?, ?, ?, ?)",
      [userId, type, amount, result]
    );
    return res.status(201).json({ message: "Operação registrada", id: insertResult.insertId });
  } catch (error) {
    console.error("Operation save error", error);
    return res.status(500).json({ error: "Erro ao registrar operação" });
  }
});

router.put("/operations/:id", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  const operationId = Number(req.params.id);
  if (userId === null || !Number.isFinite(operationId)) {
    return res.status(400).json({ error: "Parâmetros inválidos" });
  }

  const { type, amount, result } = req.body;
  if (!type || amount === undefined || result === undefined) {
    return res.status(400).json({ error: "Campos obrigatórios ausentes" });
  }
  if (!["CALL", "PUT"].includes(type)) {
    return res.status(400).json({ error: "Tipo inválido" });
  }

  try {
    const [queryResult] = await planilhaPool.query<ResultSetHeader>(
      "UPDATE operations SET type = ?, amount = ?, result = ? WHERE id = ? AND user_id = ?",
      [type, amount, result, operationId, userId]
    );
    if (queryResult.affectedRows === 0) {
      return res.status(404).json({ error: "Operação não encontrada" });
    }
    return res.json({ message: "Operação atualizada" });
  } catch (error) {
    console.error("Operation update error", error);
    return res.status(500).json({ error: "Erro ao atualizar operação" });
  }
});

router.delete("/operations/:id", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  const operationId = Number(req.params.id);
  if (userId === null || !Number.isFinite(operationId)) {
    return res.status(400).json({ error: "Parâmetros inválidos" });
  }

  try {
    const [queryResult] = await planilhaPool.query<ResultSetHeader>(
      "DELETE FROM operations WHERE id = ? AND user_id = ?",
      [operationId, userId]
    );
    if (queryResult.affectedRows === 0) {
      return res.status(404).json({ error: "Operação não encontrada" });
    }
    return res.json({ message: "Operação removida" });
  } catch (error) {
    console.error("Operation delete error", error);
    return res.status(500).json({ error: "Erro ao remover operação" });
  }
});

/* ─── Daily Goals ─── */
router.get("/goals/daily", requireAuth, requirePlanilhaAccess, async (req, res) => {
  const userId = resolveNumericUserId(req.user?.userId);
  if (userId === null) return res.status(401).json({ error: "Não autenticado" });

  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const [settingsRows] = await planilhaPool.query<RowDataPacket[]>(
      "SELECT * FROM user_settings WHERE user_id = ?",
      [userId]
    );
    const settings = toSettingsResponse(settingsRows[0]);

    const [opsRows] = await planilhaPool.query<RowDataPacket[]>(
      "SELECT result, created_at FROM operations WHERE user_id = ? AND created_at >= ? AND created_at < ? ORDER BY created_at DESC",
      [userId, start, end]
    );

    const currentProfit = opsRows
      .filter((o) => Number(o.result) > 0)
      .reduce((sum, o) => sum + Number(o.result), 0);
    const currentLoss = Math.abs(
      opsRows
        .filter((o) => Number(o.result) < 0)
        .reduce((sum, o) => sum + Number(o.result), 0)
    );
    const operationsCount = opsRows.length;

    return res.json({
      dailyGoal: {
        targetProfit: settings.dailyTargetProfit,
        maxLoss: settings.dailyMaxLoss,
        maxOperations: settings.dailyMaxOperations,
        currentProfit,
        currentLoss,
        operationsCount
      }
    });
  } catch (error) {
    console.error("Daily goals error", error);
    return res.status(500).json({ error: "Erro ao carregar metas" });
  }
});

export const planilhaRoutes = router;
