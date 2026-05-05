import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config";
import { findUserByDocument } from "../db";
import { requireAuth } from "../middleware/auth";

const router = Router();

const loginSchema = z.object({
  email: z.string().email({ message: "E-mail inválido" }),
  password: z.string().min(6, { message: "Senha muito curta" })
});

const loginByDocumentSchema = z.object({
  document: z.string().min(5, { message: "Documento inválido" }).max(64)
});

const demoUser = {
  id: "u-1",
  name: "Trader Elite",
  email: "membro@bulls.ai",
  password: "membros123",
  roles: ["member"],
  products: ["bulls-ia", "gerenciador-banca", "cursos", "mentorias"],
  avatar: "https://ui-avatars.com/api/?name=Trader+Elite&background=1d1f3b&color=fff"
};

router.post("/login", (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Verifique os campos", errors: parsed.error.flatten() });
  }

  const { email, password } = parsed.data;
  if (email !== demoUser.email || password !== demoUser.password) {
    return res.status(401).json({ message: "Credenciais inválidas" });
  }

  const token = jwt.sign(
    {
      userId: demoUser.id,
      email: demoUser.email,
      name: demoUser.name,
      roles: demoUser.roles,
      products: demoUser.products
    },
    env.jwtSecret,
    { expiresIn: "12h" }
  );

  return res.json({
    token,
    user: {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      roles: demoUser.roles,
      products: demoUser.products,
      avatar: demoUser.avatar
    }
  });
});

router.post("/login-document", async (req, res) => {
  const parsed = loginByDocumentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Documento inválido", errors: parsed.error.flatten() });
  }

  const { document } = parsed.data;
  const user = await findUserByDocument(document);
  if (!user) {
    return res.status(404).json({ message: "Documento não encontrado" });
  }

  const products = (() => {
    if (!user.offer_ids) return [] as string[];
    if (Array.isArray(user.offer_ids)) return user.offer_ids as string[];
    try {
      const parsedJson = JSON.parse(user.offer_ids as unknown as string);
      return Array.isArray(parsedJson) ? parsedJson : [];
    } catch {
      return [] as string[];
    }
  })();

  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      name: user.name,
      roles: ["member"],
      products,
      document: user.document
    },
    env.jwtSecret,
    { expiresIn: "12h" }
  );

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: ["member"],
      products,
      document: user.document
    }
  });
});

router.get("/me", requireAuth, (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Não autenticado" });
  }

  return res.json({
    user: {
      id: req.user.userId,
      name: req.user.name,
      email: req.user.email,
      roles: req.user.roles,
      products: req.user.products,
      document: req.user.document
    }
  });
});

/* ─── Guest login (no document) ─── */
router.post("/login-guest", (_req, res) => {
  const guestId = `guest-${Date.now()}`;

  const token = jwt.sign(
    {
      userId: guestId,
      email: "",
      name: "Visitante",
      roles: ["guest"],
      products: [] as string[],
      document: ""
    },
    env.jwtSecret,
    { expiresIn: "12h" }
  );

  return res.json({
    token,
    user: {
      id: guestId,
      name: "Visitante",
      email: "",
      roles: ["guest"],
      products: [],
      document: ""
    }
  });
});

export const authRoutes = router;
