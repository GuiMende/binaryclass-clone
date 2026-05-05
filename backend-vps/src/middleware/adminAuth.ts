import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config";

export interface AdminPayload {
  adminId: number;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AdminPayload;
    }
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ message: "Token não fornecido" });
  const [, token] = header.split(" ");
  if (!token) return res.status(401).json({ message: "Token inválido" });
  try {
    const payload = jwt.verify(token, env.adminJwtSecret) as AdminPayload;
    if (payload.role !== "admin") {
      return res.status(403).json({ message: "Acesso negado" });
    }
    req.admin = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Sessão expirada ou token inválido" });
  }
}
