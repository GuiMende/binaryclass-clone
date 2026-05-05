import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config";
import { adminPool, AdminRecord } from "../../adminDb";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Credenciais inválidas", errors: parsed.error.flatten() });
  }
  const { email, password } = parsed.data;

  const [rows] = await adminPool.query<AdminRecord[]>("SELECT * FROM admins WHERE email = ? LIMIT 1", [email]);

  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(401).json({ message: "Credenciais inválidas" });
  }
  const admin = rows[0];
  const ok = await bcrypt.compare(password, admin.password_hash);
  if (!ok) {
    return res.status(401).json({ message: "Credenciais inválidas" });
  }

  const token = jwt.sign(
    { adminId: admin.id, email: admin.email, role: admin.role },
    env.adminJwtSecret,
    { expiresIn: "4h" }
  );

  return res.json({ token, admin: { id: admin.id, email: admin.email, role: admin.role } });
});

export const adminAuthRoutes = router;
