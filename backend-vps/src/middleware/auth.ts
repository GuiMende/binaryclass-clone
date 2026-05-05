import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config";

export interface AuthPayload {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  products: string[];
  document?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) {
    return res.status(401).json({ message: "Token não fornecido" });
  }

  const [, token] = header.split(" ");
  if (!token) {
    return res.status(401).json({ message: "Token inválido" });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Sessão expirada ou token inválido" });
  }
}
