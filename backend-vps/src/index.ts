import cors from "cors";
import express from "express";
import { env } from "./config";
import { createDatabaseIfNeeded, ensureDatabaseConnection } from "./db";
import { createAdminDatabaseIfNeeded } from "./adminDb";
import { createPlanilhaDatabaseIfNeeded } from "./planilhaDb";
import { authRoutes } from "./routes/auth";
import { productRoutes } from "./routes/products";
import { webhookRoutes } from "./routes/webhooks";
import { courseRoutes } from "./routes/courses";
import { statsRoutes } from "./routes/stats";
import { liveRoutes } from "./routes/live";
import { adminAuthRoutes } from "./routes/admin/auth";
import { adminUsersRoutes } from "./routes/admin/users";
import { adminProductsRoutes } from "./routes/admin/products";
import { adminCourseContentRoutes } from "./routes/admin/courseContent";
import { planilhaRoutes } from "./routes/planilha";

async function bootstrap() {
  await createDatabaseIfNeeded();
  await createAdminDatabaseIfNeeded();
  await createPlanilhaDatabaseIfNeeded();
  const dbReady = await ensureDatabaseConnection();

  const app = express();
  app.use(express.json());
  app.use(
    cors({
      origin: [env.clientUrl, env.adminClientUrl],
      credentials: true
    })
  );

  app.get("/api/health", (_req, res) =>
    res.json({ status: "ok", database: dbReady ? "reachable" : "unreachable" })
  );
  app.use("/api/auth", authRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/courses", courseRoutes);
  app.use("/api/webhooks", webhookRoutes);
  app.use("/api/live", liveRoutes);
  // Admin API (frontend separado)
  app.use("/api/admin/auth", adminAuthRoutes);
  app.use("/api/admin/users", adminUsersRoutes);
  app.use("/api/admin/products", adminProductsRoutes);
  app.use("/api/admin", adminCourseContentRoutes);
  // Planilha de Gerenciamento (banco de dados separado)
  app.use("/api/planilha", planilhaRoutes);

  app.use((_req, res) => res.status(404).json({ message: "Rota não encontrada" }));

  app.listen(env.port, () => {
    console.log(`🚀 API membro online na porta ${env.port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Erro ao subir servidor", error);
  process.exit(1);
});
