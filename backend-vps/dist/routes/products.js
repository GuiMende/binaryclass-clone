"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productRoutes = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const adminDb_1 = require("../adminDb");
const db_1 = require("../db");
const url_1 = require("../utils/url");
const router = (0, express_1.Router)();
const fallbackCatalog = [
    {
        id: "bulls-ia",
        title: "Bulls IA",
        badge: "IA",
        description: "Automação de entradas com curadoria humana e IA proprietária.",
        status: "ativo",
        color: "#7c3aed",
        banner: undefined,
        checkoutUrl: "/acesso/bulls-ia",
        productUrl: "/acesso/bulls-ia",
        isOffer: true,
        isCourse: false,
        isGlobal: false,
        linkedOfferIds: [],
        sortOrder: 0
    },
    {
        id: "gerenciador-banca",
        title: "Gerenciador de Banca",
        badge: "Gestão",
        description: "Controle de stake, metas e risco em tempo real.",
        status: "ativo",
        color: "#06b6d4",
        banner: undefined,
        checkoutUrl: "/acesso/gerenciador",
        productUrl: "/acesso/gerenciador",
        isOffer: true,
        isCourse: false,
        isGlobal: false,
        linkedOfferIds: [],
        sortOrder: 0
    },
    {
        id: "cursos",
        title: "Cursos",
        badge: "Academy",
        description: "Trilhas completas para iniciantes e avançados.",
        status: "liberado",
        color: "#f97316",
        banner: undefined,
        checkoutUrl: "/acesso/cursos",
        productUrl: "/acesso/cursos",
        isOffer: true,
        isCourse: true,
        isGlobal: false,
        linkedOfferIds: [],
        sortOrder: 0
    },
    {
        id: "mentorias",
        title: "Mentorias",
        badge: "Ao vivo",
        description: "Mentorias exclusivas com traders especialistas.",
        status: "agenda",
        color: "#22c55e",
        banner: undefined,
        checkoutUrl: "/acesso/mentorias",
        productUrl: "/acesso/mentorias",
        isOffer: true,
        isCourse: false,
        isGlobal: false,
        linkedOfferIds: [],
        sortOrder: 0
    }
];
const normalizeOfferId = (value) => (value ? String(value).trim() : "");
const parseLinkedOfferIds = (raw) => {
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.from(new Set(parsed.map((value) => (value ? String(value).trim() : "")).filter(Boolean)));
    }
    catch {
        return [];
    }
};
async function loadCatalog() {
    try {
        const [rows] = await adminDb_1.adminPool.query("SELECT * FROM admin_products WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC");
        return rows.map((p) => ({
            id: p.offer_id,
            title: p.title,
            description: p.description || "",
            badge: p.is_course ? "Curso" : p.is_mentoria ? "Mentoria" : "Produto",
            status: p.is_active ? "ativo" : "inativo",
            color: p.is_course ? "#22c55e" : p.is_mentoria ? "#f97316" : "#0ea5e9",
            banner: p.banner_url || undefined,
            checkoutUrl: (0, url_1.enforceHttps)(p.is_offer ? p.checkout_url : p.requires_external_signup ? p.external_signup_url : null),
            productUrl: (0, url_1.enforceHttps)(p.product_url || p.checkout_url),
            isOffer: !!p.is_offer,
            isCourse: !!p.is_course,
            isGlobal: !!p.is_global,
            requiresExternalSignup: !!p.requires_external_signup,
            externalSignupUrl: (0, url_1.enforceHttps)(p.external_signup_url),
            openMode: p.open_mode || "same",
            checkoutOpenMode: p.checkout_open_mode || "same",
            linkedOfferIds: [
                ...parseLinkedOfferIds(p.linked_offer_ids),
                ...parseLinkedOfferIds(p.additional_offer_ids)
            ],
            hiddenOfferIds: parseLinkedOfferIds(p.hide_offer_ids),
            sortOrder: p.sort_order ?? 0
        }));
    }
    catch (error) {
        console.warn("Fallback para catálogo local, não foi possível consultar admin_products", error);
        return fallbackCatalog;
    }
}
router.get("/", auth_1.requireAuth, async (req, res) => {
    let userProducts = req.user?.products || [];
    let externalSignupCompleted = [];
    // Se tivermos ID do usuário, buscamos oferta mais recente no banco
    if (req.user?.userId) {
        const numericId = Number(req.user.userId);
        if (Number.isFinite(numericId)) {
            const dbUser = await (0, db_1.findUserById)(numericId);
            if (dbUser?.offer_ids) {
                if (Array.isArray(dbUser.offer_ids)) {
                    userProducts = dbUser.offer_ids;
                }
                else {
                    try {
                        const parsed = JSON.parse(dbUser.offer_ids);
                        if (Array.isArray(parsed)) {
                            userProducts = parsed;
                        }
                    }
                    catch {
                        // mantém lista do token
                    }
                }
            }
            externalSignupCompleted = await (0, db_1.listExternalSignupCompleted)(numericId);
        }
    }
    const normalizedUserProducts = new Set(userProducts.map((value) => normalizeOfferId(value)).filter(Boolean));
    const normalizedSignupCompleted = new Set(externalSignupCompleted.map((value) => normalizeOfferId(value)).filter(Boolean));
    const catalog = await loadCatalog();
    const hiddenGroupMinOrder = new Map();
    catalog.forEach((item) => {
        const hiddenIds = (item.hiddenOfferIds ?? []).map((id) => normalizeOfferId(id)).filter(Boolean);
        if (!hiddenIds.length)
            return;
        const groupIds = Array.from(new Set([normalizeOfferId(item.id), ...hiddenIds])).filter(Boolean).sort();
        if (!groupIds.length)
            return;
        const key = groupIds.join("|");
        const current = hiddenGroupMinOrder.get(key);
        const nextOrder = item.sortOrder ?? 0;
        if (current === undefined || nextOrder < current) {
            hiddenGroupMinOrder.set(key, nextOrder);
        }
    });
    const enriched = catalog
        .map((item) => {
        const gatingOffers = new Set();
        if (item.isOffer)
            gatingOffers.add(normalizeOfferId(item.id));
        item.linkedOfferIds.forEach((offerId) => gatingOffers.add(normalizeOfferId(offerId)));
        const hiddenOffers = new Set();
        (item.hiddenOfferIds ?? []).forEach((offerId) => hiddenOffers.add(normalizeOfferId(offerId)));
        const shouldHide = Array.from(hiddenOffers).some((offerId) => normalizedUserProducts.has(offerId));
        if (shouldHide)
            return null;
        if (hiddenOffers.size) {
            const groupIds = Array.from(new Set([normalizeOfferId(item.id), ...hiddenOffers]))
                .filter(Boolean)
                .sort();
            const groupKey = groupIds.join("|");
            const userHasGroupOffer = groupIds.some((offerId) => normalizedUserProducts.has(offerId));
            if (!userHasGroupOffer) {
                const minOrder = hiddenGroupMinOrder.get(groupKey);
                if (minOrder !== undefined && (item.sortOrder ?? 0) !== minOrder) {
                    return null;
                }
            }
        }
        const primaryOfferId = normalizeOfferId(item.id);
        const hasPrimaryOffer = primaryOfferId ? normalizedUserProducts.has(primaryOfferId) : false;
        const hasAccess = item.isGlobal ||
            hasPrimaryOffer ||
            Array.from(gatingOffers).some((offerId) => normalizedUserProducts.has(offerId));
        const hasExternalSignup = !!item.requiresExternalSignup && !!item.externalSignupUrl;
        const shouldUseSignup = hasExternalSignup && !normalizedSignupCompleted.has(primaryOfferId);
        const hiddenForAll = !item.isOffer && !item.isGlobal && gatingOffers.size === 0;
        if (hiddenForAll)
            return null;
        if (!item.isOffer && !hasAccess)
            return null;
        const checkoutUrl = item.checkoutUrl || item.productUrl || null;
        const signupUrl = item.requiresExternalSignup && item.externalSignupUrl ? item.externalSignupUrl : null;
        return {
            ...item,
            hasAccess,
            accessUrl: hasAccess
                ? (shouldUseSignup ? item.externalSignupUrl : item.productUrl)
                : (signupUrl || checkoutUrl)
        };
    })
        .filter((value) => Boolean(value));
    enriched.sort((a, b) => {
        if (a.hasAccess !== b.hasAccess)
            return a.hasAccess ? -1 : 1;
        if (a.sortOrder !== b.sortOrder)
            return a.sortOrder - b.sortOrder;
        return 0;
    });
    return res.json({ products: enriched });
});
router.post("/:offerId/access", auth_1.requireAuth, async (req, res) => {
    const offerId = normalizeOfferId(req.params.offerId);
    if (!offerId)
        return res.status(400).json({ message: "Offer inválido" });
    let userProducts = req.user?.products || [];
    let userId = null;
    if (req.user?.userId) {
        const numericId = Number(req.user.userId);
        if (Number.isFinite(numericId)) {
            userId = numericId;
            const dbUser = await (0, db_1.findUserById)(numericId);
            if (dbUser?.offer_ids) {
                if (Array.isArray(dbUser.offer_ids)) {
                    userProducts = dbUser.offer_ids;
                }
                else {
                    try {
                        const parsed = JSON.parse(dbUser.offer_ids);
                        if (Array.isArray(parsed)) {
                            userProducts = parsed;
                        }
                    }
                    catch {
                        // mantém lista do token
                    }
                }
            }
        }
    }
    const normalizedUserProducts = new Set(userProducts.map((value) => normalizeOfferId(value)).filter(Boolean));
    const catalog = await loadCatalog();
    const product = catalog.find((item) => normalizeOfferId(item.id) === offerId);
    if (!product)
        return res.status(404).json({ message: "Produto não encontrado" });
    const gatingOffers = new Set();
    if (product.isOffer)
        gatingOffers.add(normalizeOfferId(product.id));
    product.linkedOfferIds.forEach((linked) => gatingOffers.add(normalizeOfferId(linked)));
    const hasAccess = product.isGlobal ||
        Array.from(gatingOffers).some((id) => normalizedUserProducts.has(id));
    if (!hasAccess && !product.isOffer) {
        return res.status(403).json({ message: "Sem acesso" });
    }
    if (product.requiresExternalSignup && userId) {
        const completed = await (0, db_1.listExternalSignupCompleted)(userId);
        const hasCompleted = completed.map((id) => normalizeOfferId(id)).includes(offerId);
        if (!hasCompleted && product.externalSignupUrl) {
            await (0, db_1.markExternalSignupCompleted)(userId, offerId);
            return res.json({ url: product.externalSignupUrl });
        }
    }
    const fallbackUrl = (0, url_1.enforceHttps)(product.productUrl || product.checkoutUrl || null);
    if (!fallbackUrl)
        return res.status(404).json({ message: "Link não disponível" });
    return res.json({ url: fallbackUrl });
});
exports.productRoutes = router;
