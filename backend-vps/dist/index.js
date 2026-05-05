"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const config_1 = require("./config");
const db_1 = require("./db");
const adminDb_1 = require("./adminDb");
const planilhaDb_1 = require("./planilhaDb");
const auth_1 = require("./routes/auth");
const products_1 = require("./routes/products");
const webhooks_1 = require("./routes/webhooks");
const courses_1 = require("./routes/courses");
const stats_1 = require("./routes/stats");
const live_1 = require("./routes/live");
const auth_2 = require("./routes/admin/auth");
const users_1 = require("./routes/admin/users");
const products_2 = require("./routes/admin/products");
const courseContent_1 = require("./routes/admin/courseContent");
const planilha_1 = require("./routes/planilha");
async function bootstrap() {
    await (0, db_1.createDatabaseIfNeeded)();
    await (0, adminDb_1.createAdminDatabaseIfNeeded)();
    await (0, planilhaDb_1.createPlanilhaDatabaseIfNeeded)();
    const dbReady = await (0, db_1.ensureDatabaseConnection)();
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    app.use((0, cors_1.default)({
        origin: [config_1.env.clientUrl, config_1.env.adminClientUrl],
        credentials: true
    }));
    app.get("/api/health", (_req, res) => res.json({ status: "ok", database: dbReady ? "reachable" : "unreachable" }));
    app.use("/api/auth", auth_1.authRoutes);
    app.use("/api/products", products_1.productRoutes);
    app.use("/api/stats", stats_1.statsRoutes);
    app.use("/api/courses", courses_1.courseRoutes);
    app.use("/api/webhooks", webhooks_1.webhookRoutes);
    app.use("/api/live", live_1.liveRoutes);
    // Admin API (frontend separado)
    app.use("/api/admin/auth", auth_2.adminAuthRoutes);
    app.use("/api/admin/users", users_1.adminUsersRoutes);
    app.use("/api/admin/products", products_2.adminProductsRoutes);
    app.use("/api/admin", courseContent_1.adminCourseContentRoutes);
    // Planilha de Gerenciamento (banco de dados separado)
    app.use("/api/planilha", planilha_1.planilhaRoutes);
    app.use((_req, res) => res.status(404).json({ message: "Rota não encontrada" }));
    app.listen(config_1.env.port, () => {
        console.log(`🚀 API membro online na porta ${config_1.env.port}`);
    });
}
bootstrap().catch((error) => {
    console.error("Erro ao subir servidor", error);
    process.exit(1);
});
