import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { requireAdmin } from "../../middleware/adminAuth";
import { adminPool } from "../../adminDb";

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

const optionalUrl = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }
  return value;
}, z.string().url());

const optionalText = z.preprocess((value) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }
  return value;
}, z.string().min(2));

const materialSchema = z.object({
  title: z.string().trim().min(1).max(120),
  url: z.string().url()
});

const moduleSchema = z.object({
  course_product_id: z.number().int().positive(),
  title: z.string().trim().min(2).max(190),
  cover_url: optionalUrl.optional().nullable(),
  sort_order: z.number().int().min(0).optional()
});

const lessonSchema = z.object({
  title: z.string().trim().min(2).max(190),
  description: optionalText.optional().nullable(),
  video_url: z.preprocess((value) => (typeof value === "string" ? value.trim() : value), z.string().url()),
  thumbnail_url: optionalUrl.optional().nullable(),
  materials: z.array(materialSchema).optional(),
  sort_order: z.number().int().min(0).optional()
});

const parseMaterials = (raw?: string | null) => {
  if (!raw) return [] as { title: string; url: string }[];
  try {
    const parsed = JSON.parse(raw) as { title: string; url: string }[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as { title: string; url: string }[];
  }
};

router.use(requireAdmin);

router.get("/course-modules", async (req, res) => {
  const courseId = req.query.courseId ? Number(req.query.courseId) : undefined;
  const where = Number.isFinite(courseId) ? "WHERE course_product_id = ?" : "";
  const params = Number.isFinite(courseId) ? [courseId] : [];
  const [rows] = await adminPool.query<AdminCourseModuleRow[]>(
    `SELECT * FROM admin_course_modules ${where} ORDER BY sort_order ASC, created_at DESC`,
    params
  );

  if (!rows.length) {
    return res.json({ modules: [] });
  }

  const moduleIds = rows.map((row) => row.id);
  const [lessonRows] = await adminPool.query<AdminCourseLessonRow[]>(
    "SELECT * FROM admin_course_lessons WHERE module_id IN (?) ORDER BY sort_order ASC, created_at ASC",
    [moduleIds]
  );

  const lessonMap = new Map<number, AdminCourseLessonRow[]>();
  lessonRows.forEach((lesson) => {
    const list = lessonMap.get(lesson.module_id) ?? [];
    list.push(lesson);
    lessonMap.set(lesson.module_id, list);
  });

  const modules = rows.map((row) => ({
    id: row.id,
    course_product_id: row.course_product_id,
    title: row.title,
    cover_url: row.cover_url ?? "",
    sort_order: row.sort_order ?? 0,
    lessons: (lessonMap.get(row.id) ?? []).map((lesson) => ({
      id: lesson.id,
      module_id: lesson.module_id,
      title: lesson.title,
      description: lesson.description ?? "",
      video_url: lesson.video_url,
      thumbnail_url: lesson.thumbnail_url ?? "",
      materials: parseMaterials(lesson.materials_json),
      sort_order: lesson.sort_order ?? 0
    }))
  }));

  return res.json({ modules });
});

router.post("/course-modules", async (req, res) => {
  const parsed = moduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }

  const moduleData = parsed.data;
  await adminPool.query(
    `INSERT INTO admin_course_modules (course_product_id, title, cover_url, sort_order)
     VALUES (?, ?, ?, ?)` ,
    [
      moduleData.course_product_id,
      moduleData.title,
      moduleData.cover_url ?? null,
      moduleData.sort_order ?? 0
    ]
  );

  return res.status(201).json({ ok: true });
});

router.patch("/course-modules/:id", async (req, res) => {
  const parsed = moduleSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }

  const { id } = req.params;
  const [rows] = await adminPool.query<AdminCourseModuleRow[]>(
    "SELECT * FROM admin_course_modules WHERE id = ?",
    [id]
  );
  const current = rows[0];
  if (!current) return res.status(404).json({ message: "Módulo não encontrado" });

  const data = parsed.data;
  await adminPool.query(
    `UPDATE admin_course_modules SET
      course_product_id = ?,
      title = ?,
      cover_url = ?,
      sort_order = ?,
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      data.course_product_id ?? current.course_product_id,
      data.title ?? current.title,
      data.cover_url ?? current.cover_url,
      data.sort_order ?? current.sort_order ?? 0,
      id
    ]
  );

  return res.json({ ok: true });
});

router.delete("/course-modules/:id", async (req, res) => {
  const { id } = req.params;
  await adminPool.query("DELETE FROM admin_course_modules WHERE id = ?", [id]);
  return res.json({ ok: true });
});

router.post("/course-modules/:id/lessons", async (req, res) => {
  const parsed = lessonSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }

  const { id } = req.params;
  const [rows] = await adminPool.query<AdminCourseModuleRow[]>(
    "SELECT * FROM admin_course_modules WHERE id = ?",
    [id]
  );
  if (!rows[0]) return res.status(404).json({ message: "Módulo não encontrado" });

  const lesson = parsed.data;
  await adminPool.query(
    `INSERT INTO admin_course_lessons (module_id, title, description, video_url, thumbnail_url, materials_json, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)` ,
    [
      id,
      lesson.title,
      lesson.description ?? null,
      lesson.video_url,
      lesson.thumbnail_url ?? null,
      lesson.materials?.length ? JSON.stringify(lesson.materials) : null,
      lesson.sort_order ?? 0
    ]
  );

  return res.status(201).json({ ok: true });
});

router.patch("/course-lessons/:id", async (req, res) => {
  const parsed = lessonSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }

  const { id } = req.params;
  const [rows] = await adminPool.query<AdminCourseLessonRow[]>(
    "SELECT * FROM admin_course_lessons WHERE id = ?",
    [id]
  );
  const current = rows[0];
  if (!current) return res.status(404).json({ message: "Aula não encontrada" });

  const data = parsed.data;
  await adminPool.query(
    `UPDATE admin_course_lessons SET
      title = ?,
      description = ?,
      video_url = ?,
      thumbnail_url = ?,
      materials_json = ?,
      sort_order = ?,
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      data.title ?? current.title,
      data.description ?? current.description,
      data.video_url ?? current.video_url,
      data.thumbnail_url ?? current.thumbnail_url,
      data.materials ? (data.materials.length ? JSON.stringify(data.materials) : null) : current.materials_json,
      data.sort_order ?? current.sort_order ?? 0,
      id
    ]
  );

  return res.json({ ok: true });
});

router.delete("/course-lessons/:id", async (req, res) => {
  const { id } = req.params;
  await adminPool.query("DELETE FROM admin_course_lessons WHERE id = ?", [id]);
  return res.json({ ok: true });
});

export const adminCourseContentRoutes = router;
