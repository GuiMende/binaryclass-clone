import dotenv from "dotenv";

dotenv.config();

const numberOr = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const env = {
  port: numberOr(process.env.PORT, 4000),
  db: {
    host: process.env.DATABASE_HOST || "localhost",
    port: numberOr(process.env.DATABASE_PORT, 3306),
    user: process.env.DATABASE_USER || "acessomembers",
    password: process.env.DATABASE_PASSWORD || "pUv#x_Gte@Asd4_8B1#",
    database: process.env.DATABASE_NAME || "members"
  },
  adminDb: {
    host: process.env.DATABASE_HOST || "localhost",
    port: numberOr(process.env.DATABASE_PORT, 3306),
    user: process.env.DATABASE_USER || "acessomembers",
    password: process.env.DATABASE_PASSWORD || "pUv#x_Gte@Asd4_8B1#",
    database: process.env.ADMIN_DATABASE_NAME || "members_admin"
  },
  planilhaDb: {
    host: process.env.DATABASE_HOST || "localhost",
    port: numberOr(process.env.DATABASE_PORT, 3306),
    user: process.env.DATABASE_USER || "acessomembers",
    password: process.env.DATABASE_PASSWORD || "pUv#x_Gte@Asd4_8B1#",
    database: process.env.PLANILHA_DATABASE_NAME || "planilha_gerenciamento"
  },
  jwtSecret: process.env.JWT_SECRET || "dev-secret",
  adminJwtSecret: process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET || "admin-dev-secret",
  webhookSecret: process.env.WEBHOOK_SECRET || "",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173"
  ,adminClientUrl: process.env.ADMIN_CLIENT_URL || "http://localhost:5174",
  seedAdminEmail: process.env.ADMIN_SEED_EMAIL,
  seedAdminPassword: process.env.ADMIN_SEED_PASSWORD
};
