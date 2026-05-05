"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.courseRoutes = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const adminDb_1 = require("../adminDb");
const db_1 = require("../db");
const router = (0, express_1.Router)();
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
const parseMaterials = (raw) => {
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
};
router.get("/:courseKey/modules", auth_1.requireAuth, async (req, res) => {
    const courseKey = normalizeOfferId(req.params.courseKey);
    if (!courseKey)
        return res.status(400).json({ message: "Curso inválido" });
    let userProducts = req.user?.products || [];
    let watchedLessonIds = [];
    if (req.user?.userId) {
        const numericId = Number(req.user.userId);
        if (Number.isFinite(numericId)) {
            const dbUser = await (0, db_1.findUserById)(numericId);
            watchedLessonIds = await (0, db_1.getUserWatchedLessonIds)(numericId);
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
    const [rows] = await adminDb_1.adminPool.query("SELECT * FROM admin_products WHERE offer_id = ? AND is_course = 1 AND is_active = 1", [courseKey]);
    const course = rows[0];
    if (!course)
        return res.status(404).json({ message: "Curso não encontrado" });
    const normalizedUserProducts = new Set(userProducts.map((value) => normalizeOfferId(value)).filter(Boolean));
    const gatingOffers = new Set();
    if (course.is_offer)
        gatingOffers.add(normalizeOfferId(course.offer_id));
    parseLinkedOfferIds(course.linked_offer_ids).forEach((offerId) => gatingOffers.add(normalizeOfferId(offerId)));
    const hasAccess = !!course.is_global || Array.from(gatingOffers).some((offerId) => normalizedUserProducts.has(offerId));
    if (!hasAccess)
        return res.status(403).json({ message: "Sem acesso ao curso" });
    const [modules] = await adminDb_1.adminPool.query("SELECT * FROM admin_course_modules WHERE course_product_id = ? ORDER BY sort_order ASC, created_at ASC", [course.id]);
    if (!modules.length)
        return res.json({ modules: [] });
    const moduleIds = modules.map((row) => row.id);
    const [lessons] = await adminDb_1.adminPool.query("SELECT * FROM admin_course_lessons WHERE module_id IN (?) ORDER BY sort_order ASC, created_at ASC", [moduleIds]);
    const lessonMap = new Map();
    lessons.forEach((lesson) => {
        const list = lessonMap.get(lesson.module_id) ?? [];
        list.push(lesson);
        lessonMap.set(lesson.module_id, list);
    });
    const watchedSet = new Set(watchedLessonIds);
    const payload = modules.map((module) => ({
        id: module.id,
        course_product_id: module.course_product_id,
        title: module.title,
        cover_url: module.cover_url ?? "",
        sort_order: module.sort_order ?? 0,
        lessons: (lessonMap.get(module.id) ?? []).map((lesson) => ({
            id: lesson.id,
            module_id: lesson.module_id,
            title: lesson.title,
            description: lesson.description ?? "",
            video_url: lesson.video_url,
            thumbnail_url: lesson.thumbnail_url ?? "",
            materials: parseMaterials(lesson.materials_json),
            sort_order: lesson.sort_order ?? 0,
            watched: watchedSet.has(lesson.id)
        }))
    }));
    return res.json({ modules: payload, watchedLessonIds });
});
/* ─── Mark a lesson as watched ─── */
router.post("/lessons/:lessonId/watched", auth_1.requireAuth, async (req, res) => {
    const userId = Number(req.user?.userId);
    const lessonId = Number(req.params.lessonId);
    if (!Number.isFinite(userId) || !Number.isFinite(lessonId)) {
        return res.status(400).json({ message: "Parâmetros inválidos" });
    }
    try {
        await (0, db_1.markLessonWatched)(userId, lessonId);
        return res.json({ ok: true });
    }
    catch (error) {
        console.error("Erro ao marcar aula como assistida", error);
        return res.status(500).json({ message: "Erro ao salvar progresso" });
    }
});
exports.courseRoutes = router;
