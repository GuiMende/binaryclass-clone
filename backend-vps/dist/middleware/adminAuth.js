"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = require("../config");
function requireAdmin(req, res, next) {
    const header = req.headers.authorization;
    if (!header)
        return res.status(401).json({ message: "Token não fornecido" });
    const [, token] = header.split(" ");
    if (!token)
        return res.status(401).json({ message: "Token inválido" });
    try {
        const payload = jsonwebtoken_1.default.verify(token, config_1.env.adminJwtSecret);
        if (payload.role !== "admin") {
            return res.status(403).json({ message: "Acesso negado" });
        }
        req.admin = payload;
        return next();
    }
    catch (error) {
        return res.status(401).json({ message: "Sessão expirada ou token inválido" });
    }
}
