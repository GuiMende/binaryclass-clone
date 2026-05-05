import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../../middleware/adminAuth";
import { deleteUserByDocument, listUsers, updateUserByDocument } from "../../db";

const router = Router();

const updateSchema = z.object({
  name: z.string().trim().min(1).max(190).optional(),
  email: z.string().email().optional(),
  phone_number: z.string().trim().min(5).max(40).optional(),
  status: z.string().trim().max(64).optional(),
  offer_ids: z.array(z.string().min(1)).optional(),
  external_signup_completed: z.array(z.string().min(1)).optional(),
  utm_src: z.string().max(190).optional(),
  webhook_created_at: z.string().optional()
});

router.use(requireAdmin);

router.get("/", async (_req, res) => {
  const users = await listUsers();
  return res.json({ users });
});

router.patch("/:document", async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
  }
  const { document } = req.params;
  await updateUserByDocument(document, {
    name: parsed.data.name,
    email: parsed.data.email,
    phoneNumber: parsed.data.phone_number,
    status: parsed.data.status,
    offerIds: parsed.data.offer_ids,
    externalSignupCompleted: parsed.data.external_signup_completed,
    utmSrc: parsed.data.utm_src,
    webhookCreatedAt: parsed.data.webhook_created_at
  });
  return res.json({ ok: true });
});

router.delete("/:document", async (req, res) => {
  const { document } = req.params;
  await deleteUserByDocument(document);
  return res.json({ ok: true });
});

export const adminUsersRoutes = router;
