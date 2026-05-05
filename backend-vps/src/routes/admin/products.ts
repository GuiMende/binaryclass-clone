import { Router } from "express";
import { randomUUID } from "crypto";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { requireAdmin } from "../../middleware/adminAuth";
import { adminPool } from "../../adminDb";
import { enforceHttps } from "../../utils/url";

interface AdminProductRow extends RowDataPacket {
  id: number;
  title: string;
  description: string | null;
  banner_url: string | null;
  is_course: number;
  is_mentoria: number;
  is_offer: number;
  offer_id: string;
  checkout_url: string | null;
  product_url: string | null;
  requires_external_signup: number;
  external_signup_url: string | null;
  open_mode: string | null;
  checkout_open_mode: string | null;
  is_global: number;
  linked_offer_ids: string | null;
  additional_offer_ids: string | null;
  hide_offer_ids: string | null;
  is_active: number;
  sort_order: number | null;
}

const router = Router();

const urlImageRegex = /\.(png|webp)$/i;

const normalizeOfferId = (value?: string | null) => (value ? String(value).trim() : "");
const extractOfferIdFromUrl = (checkoutUrl: string) => {
  try {
    const url = new URL(checkoutUrl);
    const segments = url.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return normalizeOfferId(last);
  } catch {
    return normalizeOfferId(checkoutUrl.split("/").filter(Boolean).pop() ?? "");
  }
};

const sanitizeLinkedOfferIds = (ids?: string[] | null) => {
  if (!ids) return [] as string[];
  return Array.from(new Set(ids.map((value) => normalizeOfferId(value)).filter(Boolean)));
};

const optionalUrl = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }
  return value;
}, z.string().url());

const optionalOfferId = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : "";
  }
  return value;
}, z.string().trim().max(190));

const parseLinkedOfferIds = (raw?: string | null) => {
  if (!raw) return [] as string[];
  try {
    const parsed = JSON.parse(raw) as string[];
    return sanitizeLinkedOfferIds(parsed);
  } catch {
    return [] as string[];
  }
};

const productSchema = z.object({
  title: z.string().trim().min(2).max(190),
  description: z.string().trim().min(2),
  banner_url: z.string().url().regex(urlImageRegex, "Use PNG ou WEBP"),
  is_course: z.boolean(),
  is_mentoria: z.boolean(),
  is_offer: z.boolean(),
  checkout_url: optionalUrl.optional().nullable(),
  product_url: z.string().url(),
  requires_external_signup: z.boolean().optional(),
  external_signup_url: optionalUrl.optional().nullable(),
  open_mode: z.enum(["same", "new_tab", "modal"]).optional(),
  checkout_open_mode: z.enum(["same", "new_tab", "modal"]).optional(),
  is_global: z.boolean().optional(),
  linked_offer_ids: z.array(z.string().trim().min(2).max(190)).optional(),
  additional_offer_ids: z.array(z.string().trim().min(2).max(190)).optional(),
  hide_offer_ids: z.array(z.string().trim().min(2).max(190)).optional(),
  offer_id: optionalOfferId.optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().min(0).optional()
});

router.use(requireAdmin);

router.get("/", async (_req, res) => {
  const [rows] = await adminPool.query<AdminProductRow[]>(
    "SELECT * FROM admin_products ORDER BY sort_order ASC, created_at DESC"
  );
  const products = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    banner_url: row.banner_url ?? "",
    is_course: !!row.is_course,
    is_mentoria: !!row.is_mentoria,
    is_offer: !!row.is_offer || !!row.checkout_url,
    offer_id: normalizeOfferId(row.offer_id) || row.offer_id,
    checkout_url: enforceHttps(row.checkout_url),
    product_url: enforceHttps(row.product_url) ?? "",
    requires_external_signup: !!row.requires_external_signup,
    external_signup_url: enforceHttps(row.external_signup_url),
    open_mode: row.open_mode ?? "same",
    checkout_open_mode: row.checkout_open_mode ?? "same",
    is_global: !!row.is_global,
    linked_offer_ids: parseLinkedOfferIds(row.linked_offer_ids),
    additional_offer_ids: parseLinkedOfferIds(row.additional_offer_ids),
    hide_offer_ids: parseLinkedOfferIds(row.hide_offer_ids),
    is_active: !!row.is_active,
    sort_order: row.sort_order ?? 0
  }));
  return res.json({ products });
});

router.post("/", async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }

  const p = parsed.data;
  const isOffer = !!p.is_offer;
  const checkoutUrl = isOffer ? p.checkout_url : null;
  const safeCheckoutUrl = enforceHttps(checkoutUrl);
  const isGlobal = isOffer ? false : !!p.is_global;
  const linkedOffers = sanitizeLinkedOfferIds(p.linked_offer_ids);
  const additionalOffers = sanitizeLinkedOfferIds(p.additional_offer_ids);
  const hiddenOffers = sanitizeLinkedOfferIds(p.hide_offer_ids);
  const requiresExternalSignup = !!p.requires_external_signup;
  const externalSignupUrl = requiresExternalSignup ? (p.external_signup_url ?? null) : null;
  const safeExternalSignupUrl = requiresExternalSignup ? enforceHttps(externalSignupUrl) : null;
  const openMode = p.open_mode ?? "same";
  const checkoutOpenMode = p.checkout_open_mode ?? "same";
  const safeProductUrl = enforceHttps(p.product_url) ?? "";

  if (isOffer && !checkoutUrl) {
    return res.status(400).json({ message: "Informe a URL de checkout para ofertas." });
  }

  if (requiresExternalSignup && !externalSignupUrl) {
    return res.status(400).json({ message: "Informe a URL de cadastro externo." });
  }

  let offerId = normalizeOfferId(p.offer_id);
  if (isOffer && safeCheckoutUrl) {
    offerId = extractOfferIdFromUrl(safeCheckoutUrl);
  }
  if (!offerId) {
    offerId = randomUUID();
  }

  try {
    await adminPool.query(
      `INSERT INTO admin_products (title, description, banner_url, is_course, is_mentoria, is_offer, offer_id, checkout_url, product_url, requires_external_signup, external_signup_url, open_mode, checkout_open_mode, is_global, linked_offer_ids, additional_offer_ids, hide_offer_ids, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.title,
        p.description,
        p.banner_url,
        p.is_course ? 1 : 0,
        p.is_mentoria ? 1 : 0,
        isOffer ? 1 : 0,
        offerId,
        safeCheckoutUrl,
        safeProductUrl,
        requiresExternalSignup ? 1 : 0,
        safeExternalSignupUrl,
        openMode,
        checkoutOpenMode,
        isGlobal ? 1 : 0,
        linkedOffers.length ? JSON.stringify(linkedOffers) : null,
        additionalOffers.length ? JSON.stringify(additionalOffers) : null,
        hiddenOffers.length ? JSON.stringify(hiddenOffers) : null,
        p.is_active ? 1 : 0,
        p.sort_order ?? 0
      ]
    );
    return res.status(201).json({ ok: true });
  } catch (error: any) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Já existe um produto com este Offer ID." });
    }
    console.error("Erro ao criar produto admin", error);
    return res.status(500).json({ message: "Erro ao criar produto" });
  }
});

router.patch("/:id", async (req, res) => {
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }
  const { id } = req.params;
  const [rows] = await adminPool.query<AdminProductRow[]>("SELECT * FROM admin_products WHERE id = ?", [id]);
  const current = rows[0];
  if (!current) {
    return res.status(404).json({ message: "Produto não encontrado" });
  }

  const data = parsed.data;
  const currentIsOffer = !!current.is_offer || !!current.checkout_url;
  const nextIsOffer = data.is_offer !== undefined ? data.is_offer : currentIsOffer;
  let nextCheckout = nextIsOffer ? (data.checkout_url ?? current.checkout_url) : null;
  nextCheckout = nextCheckout ? nextCheckout.trim() : null;
  if (nextIsOffer && !nextCheckout) {
    return res.status(400).json({ message: "Ofertas precisam de um checkout válido." });
  }

  const nextLinked = data.linked_offer_ids
    ? sanitizeLinkedOfferIds(data.linked_offer_ids)
    : parseLinkedOfferIds(current.linked_offer_ids);
  const nextAdditional = data.additional_offer_ids
    ? sanitizeLinkedOfferIds(data.additional_offer_ids)
    : parseLinkedOfferIds(current.additional_offer_ids);
  const nextHidden = data.hide_offer_ids
    ? sanitizeLinkedOfferIds(data.hide_offer_ids)
    : parseLinkedOfferIds(current.hide_offer_ids);
  const nextRequiresExternal = data.requires_external_signup !== undefined
    ? data.requires_external_signup
    : !!current.requires_external_signup;
  const nextExternalSignupUrl = nextRequiresExternal
    ? (data.external_signup_url ?? current.external_signup_url ?? null)
    : null;
  const nextOpenMode = data.open_mode ?? current.open_mode ?? "same";
  const nextCheckoutOpenMode = data.checkout_open_mode ?? current.checkout_open_mode ?? "same";
  const nextIsGlobal = data.is_global !== undefined ? data.is_global : !!current.is_global;
  const nextSortOrder = data.sort_order !== undefined ? data.sort_order : current.sort_order ?? 0;
  const safeProductUrl = enforceHttps(data.product_url ?? current.product_url) ?? "";
  const safeNextCheckout = nextCheckout ? enforceHttps(nextCheckout) : null;
  const safeNextExternalSignupUrl = nextRequiresExternal ? enforceHttps(nextExternalSignupUrl) : null;

  if (nextRequiresExternal && !nextExternalSignupUrl) {
    return res.status(400).json({ message: "Informe a URL de cadastro externo." });
  }

  let nextOfferId = normalizeOfferId(data.offer_id) || normalizeOfferId(current.offer_id);
  if (nextIsOffer) {
    if (safeNextCheckout) {
      nextOfferId = extractOfferIdFromUrl(safeNextCheckout);
    }
  } else if (!nextOfferId) {
    nextOfferId = randomUUID();
  }

  const safeLinked = nextLinked;
  const safeAdditional = nextAdditional;
  const safeHidden = nextHidden;
  const safeIsGlobal = nextIsOffer ? false : nextIsGlobal;

  try {
    await adminPool.query(
      `UPDATE admin_products SET
        title = ?,
        description = ?,
        banner_url = ?,
        is_course = ?,
        is_mentoria = ?,
        is_offer = ?,
        offer_id = ?,
        checkout_url = ?,
        product_url = ?,
        requires_external_signup = ?,
        external_signup_url = ?,
        open_mode = ?,
        checkout_open_mode = ?,
        is_global = ?,
        linked_offer_ids = ?,
        additional_offer_ids = ?,
        hide_offer_ids = ?,
        is_active = ?,
        sort_order = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        data.title ?? current.title,
        data.description ?? current.description,
        data.banner_url ?? current.banner_url,
        data.is_course === undefined ? current.is_course : data.is_course ? 1 : 0,
        data.is_mentoria === undefined ? current.is_mentoria : data.is_mentoria ? 1 : 0,
        nextIsOffer ? 1 : 0,
        nextOfferId,
        safeNextCheckout,
        safeProductUrl,
        nextRequiresExternal ? 1 : 0,
        safeNextExternalSignupUrl,
        nextOpenMode,
        nextCheckoutOpenMode,
        safeIsGlobal ? 1 : 0,
        safeLinked.length ? JSON.stringify(safeLinked) : null,
        safeAdditional.length ? JSON.stringify(safeAdditional) : null,
        safeHidden.length ? JSON.stringify(safeHidden) : null,
        data.is_active === undefined ? current.is_active : data.is_active ? 1 : 0,
        nextSortOrder,
        id
      ]
    );
    return res.json({ ok: true });
  } catch (error: any) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Já existe um produto com este Offer ID." });
    }
    console.error("Erro ao atualizar produto admin", error);
    return res.status(500).json({ message: "Erro ao atualizar produto" });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  await adminPool.query("DELETE FROM admin_products WHERE id = ?", [id]);
  return res.json({ ok: true });
});

export const adminProductsRoutes = router;
