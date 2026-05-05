"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const config_1 = require("../config");
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email({ message: "E-mail inválido" }),
    password: zod_1.z.string().min(6, { message: "Senha muito curta" })
});
const loginByDocumentSchema = zod_1.z.object({
    document: zod_1.z.string().min(5, { message: "Documento inválido" }).max(64)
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
    const token = jsonwebtoken_1.default.sign({
        userId: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
        roles: demoUser.roles,
        products: demoUser.products
    }, config_1.env.jwtSecret, { expiresIn: "12h" });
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
    const user = await (0, db_1.findUserByDocument)(document);
    if (!user) {
        return res.status(404).json({ message: "Documento não encontrado" });
    }
    const products = (() => {
        if (!user.offer_ids)
            return [];
        if (Array.isArray(user.offer_ids))
            return user.offer_ids;
        try {
            const parsedJson = JSON.parse(user.offer_ids);
            return Array.isArray(parsedJson) ? parsedJson : [];
        }
        catch {
            return [];
        }
    })();
    const token = jsonwebtoken_1.default.sign({
        userId: user.id,
        email: user.email,
        name: user.name,
        roles: ["member"],
        products,
        document: user.document
    }, config_1.env.jwtSecret, { expiresIn: "12h" });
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
router.get("/me", auth_1.requireAuth, (req, res) => {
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
    const token = jsonwebtoken_1.default.sign({
        userId: guestId,
        email: "",
        name: "Visitante",
        roles: ["guest"],
        products: [],
        document: ""
    }, config_1.env.jwtSecret, { expiresIn: "12h" });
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
exports.authRoutes = router;
