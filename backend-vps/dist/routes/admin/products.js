"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminProductsRoutes = void 0;
const express_1 = require("express");
const crypto_1 = require("crypto");
const zod_1 = require("zod");
const adminAuth_1 = require("../../middleware/adminAuth");
const adminDb_1 = require("../../adminDb");
const url_1 = require("../../utils/url");
const router = (0, express_1.Router)();
const urlImageRegex = /\.(png|webp)$/i;
const normalizeOfferId = (value) => (value ? String(value).trim() : "");
const extractOfferIdFromUrl = (checkoutUrl) => {
    try {
        const url = new URL(checkoutUrl);
        const segments = url.pathname.split("/").filter(Boolean);
        const last = segments[segments.length - 1];
        return normalizeOfferId(last);
    }
    catch {
        return normalizeOfferId(checkoutUrl.split("/").filter(Boolean).pop() ?? "");
    }
};
const sanitizeLinkedOfferIds = (ids) => {
    if (!ids)
        return [];
    return Array.from(new Set(ids.map((value) => normalizeOfferId(value)).filter(Boolean)));
};
const optionalUrl = zod_1.z.preprocess((value) => {
    if (value === null || value === undefined)
        return undefined;
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed.length ? trimmed : undefined;
    }
    return value;
}, zod_1.z.string().url());
const optionalOfferId = zod_1.z.preprocess((value) => {
    if (value === null || value === undefined)
        return undefined;
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed.length ? trimmed : "";
    }
    return value;
}, zod_1.z.string().trim().max(190));
const parseLinkedOfferIds = (raw) => {
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        return sanitizeLinkedOfferIds(parsed);
    }
    catch {
        return [];
    }
};
const productSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(2).max(190),
    description: zod_1.z.string().trim().min(2),
    banner_url: zod_1.z.string().url().regex(urlImageRegex, "Use PNG ou WEBP"),
    is_course: zod_1.z.boolean(),
    is_mentoria: zod_1.z.boolean(),
    is_offer: zod_1.z.boolean(),
    checkout_url: optionalUrl.optional().nullable(),
    product_url: zod_1.z.string().url(),
    requires_external_signup: zod_1.z.boolean().optional(),
    external_signup_url: optionalUrl.optional().nullable(),
    open_mode: zod_1.z.enum(["same", "new_tab", "modal"]).optional(),
    checkout_open_mode: zod_1.z.enum(["same", "new_tab", "modal"]).optional(),
    is_global: zod_1.z.boolean().optional(),
    linked_offer_ids: zod_1.z.array(zod_1.z.string().trim().min(2).max(190)).optional(),
    additional_offer_ids: zod_1.z.array(zod_1.z.string().trim().min(2).max(190)).optional(),
    hide_offer_ids: zod_1.z.array(zod_1.z.string().trim().min(2).max(190)).optional(),
    offer_id: optionalOfferId.optional(),
    is_active: zod_1.z.boolean().default(true),
    sort_order: zod_1.z.number().int().min(0).optional()
});
router.use(adminAuth_1.requireAdmin);
router.get("/", async (_req, res) => {
    const [rows] = await adminDb_1.adminPool.query("SELECT * FROM admin_products ORDER BY sort_order ASC, created_at DESC");
    const products = rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description ?? "",
        banner_url: row.banner_url ?? "",
        is_course: !!row.is_course,
        is_mentoria: !!row.is_mentoria,
        is_offer: !!row.is_offer || !!row.checkout_url,
        offer_id: normalizeOfferId(row.offer_id) || row.offer_id,
        checkout_url: (0, url_1.enforceHttps)(row.checkout_url),
        product_url: (0, url_1.enforceHttps)(row.product_url) ?? "",
        requires_external_signup: !!row.requires_external_signup,
        external_signup_url: (0, url_1.enforceHttps)(row.external_signup_url),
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
    const safeCheckoutUrl = (0, url_1.enforceHttps)(checkoutUrl);
    const isGlobal = isOffer ? false : !!p.is_global;
    const linkedOffers = sanitizeLinkedOfferIds(p.linked_offer_ids);
    const additionalOffers = sanitizeLinkedOfferIds(p.additional_offer_ids);
    const hiddenOffers = sanitizeLinkedOfferIds(p.hide_offer_ids);
    const requiresExternalSignup = !!p.requires_external_signup;
    const externalSignupUrl = requiresExternalSignup ? (p.external_signup_url ?? null) : null;
    const safeExternalSignupUrl = requiresExternalSignup ? (0, url_1.enforceHttps)(externalSignupUrl) : null;
    const openMode = p.open_mode ?? "same";
    const checkoutOpenMode = p.checkout_open_mode ?? "same";
    const safeProductUrl = (0, url_1.enforceHttps)(p.product_url) ?? "";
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
        offerId = (0, crypto_1.randomUUID)();
    }
    try {
        await adminDb_1.adminPool.query(`INSERT INTO admin_products (title, description, banner_url, is_course, is_mentoria, is_offer, offer_id, checkout_url, product_url, requires_external_signup, external_signup_url, open_mode, checkout_open_mode, is_global, linked_offer_ids, additional_offer_ids, hide_offer_ids, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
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
        ]);
        return res.status(201).json({ ok: true });
    }
    catch (error) {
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
    const [rows] = await adminDb_1.adminPool.query("SELECT * FROM admin_products WHERE id = ?", [id]);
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
    const safeProductUrl = (0, url_1.enforceHttps)(data.product_url ?? current.product_url) ?? "";
    const safeNextCheckout = nextCheckout ? (0, url_1.enforceHttps)(nextCheckout) : null;
    const safeNextExternalSignupUrl = nextRequiresExternal ? (0, url_1.enforceHttps)(nextExternalSignupUrl) : null;
    if (nextRequiresExternal && !nextExternalSignupUrl) {
        return res.status(400).json({ message: "Informe a URL de cadastro externo." });
    }
    let nextOfferId = normalizeOfferId(data.offer_id) || normalizeOfferId(current.offer_id);
    if (nextIsOffer) {
        if (safeNextCheckout) {
            nextOfferId = extractOfferIdFromUrl(safeNextCheckout);
        }
    }
    else if (!nextOfferId) {
        nextOfferId = (0, crypto_1.randomUUID)();
    }
    const safeLinked = nextLinked;
    const safeAdditional = nextAdditional;
    const safeHidden = nextHidden;
    const safeIsGlobal = nextIsOffer ? false : nextIsGlobal;
    try {
        await adminDb_1.adminPool.query(`UPDATE admin_products SET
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
       WHERE id = ?`, [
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
        ]);
        return res.json({ ok: true });
    }
    catch (error) {
        if (error?.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "Já existe um produto com este Offer ID." });
        }
        console.error("Erro ao atualizar produto admin", error);
        return res.status(500).json({ message: "Erro ao atualizar produto" });
    }
});
router.delete("/:id", async (req, res) => {
    const { id } = req.params;
    await adminDb_1.adminPool.query("DELETE FROM admin_products WHERE id = ?", [id]);
    return res.json({ ok: true });
});
exports.adminProductsRoutes = router;
