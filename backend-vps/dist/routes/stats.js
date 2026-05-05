"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.statsRoutes = void 0;
const express_1 = require("express");
const db_1 = require("../db");
const adminDb_1 = require("../adminDb");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
/* ─── General stats (public) ─── */
router.get("/", async (_req, res) => {
    try {
        const [totalRows] = await db_1.pool.query("SELECT COUNT(*) as total FROM users");
        const [activeRows] = await db_1.pool.query("SELECT COUNT(*) as active FROM users WHERE COALESCE(JSON_LENGTH(offer_ids), 0) > 0");
        const totalStudents = Number(totalRows?.[0]?.total ?? 0);
        const activeStudents = Number(activeRows?.[0]?.active ?? 0);
        return res.json({ totalStudents, activeStudents });
    }
    catch (error) {
        console.error("Erro ao carregar estatísticas", error);
        return res.status(500).json({ message: "Erro ao carregar estatísticas" });
    }
});
/* ─── Online users (deterministic pseudo-random so all users see the same value) ─── */
// Simple seeded PRNG (mulberry32)
function seededRandom(seed) {
    let t = (seed + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Pre-generate a schedule of "online users" values for each 30-second slot in the current hour.
// All users calling at the same moment get the same number.
// The value drifts slowly: each slot can differ by at most ±4 from the previous one.
let cachedHour = -1;
let schedule = [];
function getOnlineUsers() {
    const now = new Date();
    const hour = now.getFullYear() * 1000000 + (now.getMonth() + 1) * 10000 + now.getDate() * 100 + now.getHours();
    if (hour !== cachedHour) {
        // Generate 120 slots (one per 30 seconds in the hour)
        const slots = [];
        let current = 40 + Math.floor(seededRandom(hour) * 70); // start 40-109
        for (let i = 0; i < 120; i++) {
            slots.push(current);
            const rng = seededRandom(hour * 1000 + i);
            // Sometimes stay the same, sometimes drift
            if (rng < 0.35) {
                // stay same — creates those "pauses"
            }
            else {
                const delta = Math.floor(seededRandom(hour * 2000 + i) * 5) - 2; // -2 to +2
                current = Math.max(40, Math.min(109, current + delta));
            }
        }
        schedule = slots;
        cachedHour = hour;
    }
    const slotIndex = Math.floor((now.getMinutes() * 60 + now.getSeconds()) / 30);
    return schedule[Math.min(slotIndex, schedule.length - 1)];
}
router.get("/online-users", (_req, res) => {
    return res.json({ onlineUsers: getOnlineUsers() });
});
/* ─── User-specific stats (completion + tools acquired) ─── */
router.get("/user-stats", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = Number(req.user?.userId);
        if (!Number.isFinite(userId)) {
            return res.status(400).json({ message: "Usuário inválido" });
        }
        // Get user's offer_ids from DB
        const dbUser = await (0, db_1.findUserById)(userId);
        let userOfferIds = [];
        if (dbUser?.offer_ids) {
            if (Array.isArray(dbUser.offer_ids)) {
                userOfferIds = dbUser.offer_ids;
            }
            else {
                try {
                    const parsed = JSON.parse(dbUser.offer_ids);
                    if (Array.isArray(parsed))
                        userOfferIds = parsed;
                }
                catch { /* keep empty */ }
            }
        }
        const normalizedUserProducts = new Set(userOfferIds.map((v) => String(v).trim()).filter(Boolean));
        // Count visible products and how many user has access to
        // (mirrors the same hide/visibility logic used by the products route)
        let totalProducts = 0;
        let ownedProducts = 0;
        try {
            const [allProducts] = await adminDb_1.adminPool.query("SELECT offer_id, is_offer, is_course, is_global, linked_offer_ids, additional_offer_ids, hide_offer_ids, sort_order FROM admin_products WHERE is_active = 1 AND is_course = 0 ORDER BY sort_order ASC");
            const norm = (v) => (v ? String(v).trim() : "");
            // Build hiddenGroupMinOrder (same as products route)
            const hiddenGroupMinOrder = new Map();
            for (const item of allProducts) {
                const hiddenIds = parseJsonArray(item.hide_offer_ids).map(norm).filter(Boolean);
                if (!hiddenIds.length)
                    continue;
                const groupIds = Array.from(new Set([norm(item.offer_id), ...hiddenIds])).filter(Boolean).sort();
                if (!groupIds.length)
                    continue;
                const key = groupIds.join("|");
                const nextOrder = item.sort_order ?? 0;
                const current = hiddenGroupMinOrder.get(key);
                if (current === undefined || nextOrder < current) {
                    hiddenGroupMinOrder.set(key, nextOrder);
                }
            }
            for (const p of allProducts) {
                const offerId = norm(p.offer_id);
                const isGlobal = !!p.is_global;
                const isOffer = !!p.is_offer;
                const linked = parseJsonArray(p.linked_offer_ids).map(norm).filter(Boolean);
                const additional = parseJsonArray(p.additional_offer_ids).map(norm).filter(Boolean);
                const hiddenIds = parseJsonArray(p.hide_offer_ids).map(norm).filter(Boolean);
                // If user owns any of the hide_offer_ids, this product row is hidden
                if (hiddenIds.some((id) => normalizedUserProducts.has(id)))
                    continue;
                // Pair-hiding: when two products hide each other and user owns neither,
                // only the one with the lowest sort_order in the group is shown
                if (hiddenIds.length) {
                    const groupIds = Array.from(new Set([offerId, ...hiddenIds])).filter(Boolean).sort();
                    const groupKey = groupIds.join("|");
                    const userHasGroupOffer = groupIds.some((id) => normalizedUserProducts.has(id));
                    if (!userHasGroupOffer) {
                        const minOrder = hiddenGroupMinOrder.get(groupKey);
                        if (minOrder !== undefined && (p.sort_order ?? 0) !== minOrder)
                            continue;
                    }
                }
                // Gating offers (primary + linked + additional)
                const gatingOffers = new Set();
                if (isOffer && offerId)
                    gatingOffers.add(offerId);
                linked.forEach((id) => gatingOffers.add(id));
                additional.forEach((id) => gatingOffers.add(id));
                // Non-offer, non-global with no gating offers → hidden for all
                if (!isOffer && !isGlobal && gatingOffers.size === 0)
                    continue;
                // Non-offer, non-global without access → not visible
                if (!isOffer && !isGlobal) {
                    const hasAccess = [...gatingOffers].some((id) => normalizedUserProducts.has(id));
                    if (!hasAccess)
                        continue;
                }
                // Product is visible — count it
                totalProducts++;
                const hasAccess = isGlobal ||
                    (offerId ? normalizedUserProducts.has(offerId) : false) ||
                    [...gatingOffers].some((id) => normalizedUserProducts.has(id));
                if (hasAccess)
                    ownedProducts++;
            }
        }
        catch {
            // fallback: can't connect to admin DB
        }
        // Count total lessons available to user's courses and how many watched
        let totalLessons = 0;
        let watchedLessons = 0;
        try {
            const [courseProducts] = await adminDb_1.adminPool.query("SELECT id, offer_id, is_global, linked_offer_ids, additional_offer_ids FROM admin_products WHERE is_active = 1 AND is_course = 1");
            const accessibleCourseIds = [];
            for (const cp of courseProducts) {
                const offerId = String(cp.offer_id ?? "").trim();
                const isGlobal = !!cp.is_global;
                const linked = parseJsonArray(cp.linked_offer_ids);
                const additional = parseJsonArray(cp.additional_offer_ids);
                const allIds = [offerId, ...linked, ...additional].map((v) => String(v).trim()).filter(Boolean);
                if (isGlobal || allIds.some((id) => normalizedUserProducts.has(id))) {
                    accessibleCourseIds.push(Number(cp.id));
                }
            }
            if (accessibleCourseIds.length > 0) {
                // Get all modules for these courses
                const [modules] = await adminDb_1.adminPool.query(`SELECT id FROM admin_course_modules WHERE course_product_id IN (${accessibleCourseIds.map(() => "?").join(",")})`, accessibleCourseIds);
                const moduleIds = modules.map((m) => Number(m.id));
                if (moduleIds.length > 0) {
                    const [lessons] = await adminDb_1.adminPool.query(`SELECT id FROM admin_course_lessons WHERE module_id IN (${moduleIds.map(() => "?").join(",")})`, moduleIds);
                    totalLessons = lessons.length;
                    const allLessonIds = new Set(lessons.map((l) => Number(l.id)));
                    const watchedIds = await (0, db_1.getUserWatchedLessonIds)(userId);
                    // Only count lessons that actually exist in accessible courses
                    watchedLessons = watchedIds.filter((id) => allLessonIds.has(id)).length;
                }
            }
        }
        catch {
            // fallback if admin DB is unavailable
        }
        const completionPercent = totalLessons > 0 ? Math.round((watchedLessons / totalLessons) * 100) : 0;
        const toolsPercent = totalProducts > 0 ? Math.round((ownedProducts / totalProducts) * 100) : 0;
        return res.json({
            completionPercent,
            watchedLessons,
            totalLessons,
            toolsPercent,
            ownedProducts,
            totalProducts
        });
    }
    catch (error) {
        console.error("Erro ao carregar user-stats", error);
        return res.status(500).json({ message: "Erro ao carregar estatísticas do usuário" });
    }
});
function parseJsonArray(raw) {
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
}
exports.statsRoutes = router;
