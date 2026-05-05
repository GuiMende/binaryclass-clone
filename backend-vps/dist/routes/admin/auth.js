"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminAuthRoutes = void 0;
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const config_1 = require("../../config");
const adminDb_1 = require("../../adminDb");
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8)
});
router.post("/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Credenciais inválidas", errors: parsed.error.flatten() });
    }
    const { email, password } = parsed.data;
    const [rows] = await adminDb_1.adminPool.query("SELECT * FROM admins WHERE email = ? LIMIT 1", [email]);
    if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(401).json({ message: "Credenciais inválidas" });
    }
    const admin = rows[0];
    const ok = await bcryptjs_1.default.compare(password, admin.password_hash);
    if (!ok) {
        return res.status(401).json({ message: "Credenciais inválidas" });
    }
    const token = jsonwebtoken_1.default.sign({ adminId: admin.id, email: admin.email, role: admin.role }, config_1.env.adminJwtSecret, { expiresIn: "4h" });
    return res.json({ token, admin: { id: admin.id, email: admin.email, role: admin.role } });
});
exports.adminAuthRoutes = router;
