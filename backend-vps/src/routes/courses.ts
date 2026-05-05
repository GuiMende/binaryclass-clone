import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { requireAuth } from "../middleware/auth";
import { adminPool } from "../adminDb";
import { findUserById, getUserWatchedLessonIds, markLessonWatched } from "../db";

interface AdminProductRow extends RowDataPacket {
  id: number;
  offer_id: string;
  is_course: number;
  is_offer: number;
  is_global: number;
  linked_offer_ids: string | null;
  is_active: number;
}

interface AdminCourseModuleRow extends RowDataPacket {
  id: number;
  course_product_id: number;
  title: string;
  cover_url: string | null;
  sort_order: number | null;
}

interface AdminCourseLessonRow extends RowDataPacket {
  id: number;
  module_id: number;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  materials_json: string | null;
  sort_order: number | null;
}

const router = Router();

const normalizeOfferId = (value?: string | null) => (value ? String(value).trim() : "");

const parseLinkedOfferIds = (raw?: string | null) => {
  if (!raw) return [] as string[];
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.from(new Set(parsed.map((value) => (value ? String(value).trim() : "")).filter(Boolean)));
  } catch {
    return [] as string[];
  }
};

const parseMaterials = (raw?: string | null) => {
  if (!raw) return [] as { title: string; url: string }[];
  try {
    const parsed = JSON.parse(raw) as { title: string; url: string }[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as { title: string; url: string }[];
  }
};

router.get("/:courseKey/modules", requireAuth, async (req, res) => {
  const courseKey = normalizeOfferId(req.params.courseKey);
  if (!courseKey) return res.status(400).json({ message: "Curso inválido" });

  let userProducts = req.user?.products || [];
  let watchedLessonIds: number[] = [];
  if (req.user?.userId) {
    const numericId = Number(req.user.userId);
    if (Number.isFinite(numericId)) {
      const dbUser = await findUserById(numericId);
      watchedLessonIds = await getUserWatchedLessonIds(numericId);
      if (dbUser?.offer_ids) {
        if (Array.isArray(dbUser.offer_ids)) {
          userProducts = dbUser.offer_ids as unknown as string[];
        } else {
          try {
            const parsed = JSON.parse(dbUser.offer_ids as unknown as string);
            if (Array.isArray(parsed)) {
              userProducts = parsed as string[];
            }
          } catch {
            // mantém lista do token
          }
        }
      }
    }
  }

  const [rows] = await adminPool.query<AdminProductRow[]>(
    "SELECT * FROM admin_products WHERE offer_id = ? AND is_course = 1 AND is_active = 1",
    [courseKey]
  );
  const course = rows[0];
  if (!course) return res.status(404).json({ message: "Curso não encontrado" });

  const normalizedUserProducts = new Set(userProducts.map((value) => normalizeOfferId(value)).filter(Boolean));
  const gatingOffers = new Set<string>();
  if (course.is_offer) gatingOffers.add(normalizeOfferId(course.offer_id));
  parseLinkedOfferIds(course.linked_offer_ids).forEach((offerId) => gatingOffers.add(normalizeOfferId(offerId)));

  const hasAccess =
    !!course.is_global || Array.from(gatingOffers).some((offerId) => normalizedUserProducts.has(offerId));

  if (!hasAccess) return res.status(403).json({ message: "Sem acesso ao curso" });

  const [modules] = await adminPool.query<AdminCourseModuleRow[]>(
    "SELECT * FROM admin_course_modules WHERE course_product_id = ? ORDER BY sort_order ASC, created_at ASC",
    [course.id]
  );

  if (!modules.length) return res.json({ modules: [] });

  const moduleIds = modules.map((row) => row.id);
  const [lessons] = await adminPool.query<AdminCourseLessonRow[]>(
    "SELECT * FROM admin_course_lessons WHERE module_id IN (?) ORDER BY sort_order ASC, created_at ASC",
    [moduleIds]
  );

  const lessonMap = new Map<number, AdminCourseLessonRow[]>();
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
router.post("/lessons/:lessonId/watched", requireAuth, async (req, res) => {
  const userId = Number(req.user?.userId);
  const lessonId = Number(req.params.lessonId);
  if (!Number.isFinite(userId) || !Number.isFinite(lessonId)) {
    return res.status(400).json({ message: "Parâmetros inválidos" });
  }
  try {
    await markLessonWatched(userId, lessonId);
    return res.json({ ok: true });
  } catch (error) {
    console.error("Erro ao marcar aula como assistida", error);
    return res.status(500).json({ message: "Erro ao salvar progresso" });
  }
});

export const courseRoutes = router;
