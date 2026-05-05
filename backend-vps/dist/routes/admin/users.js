"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminUsersRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const adminAuth_1 = require("../../middleware/adminAuth");
const db_1 = require("../../db");
const router = (0, express_1.Router)();
const updateSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(1).max(190).optional(),
    email: zod_1.z.string().email().optional(),
    phone_number: zod_1.z.string().trim().min(5).max(40).optional(),
    status: zod_1.z.string().trim().max(64).optional(),
    offer_ids: zod_1.z.array(zod_1.z.string().min(1)).optional(),
    external_signup_completed: zod_1.z.array(zod_1.z.string().min(1)).optional(),
    utm_src: zod_1.z.string().max(190).optional(),
    webhook_created_at: zod_1.z.string().optional()
});
router.use(adminAuth_1.requireAdmin);
router.get("/", async (_req, res) => {
    const users = await (0, db_1.listUsers)();
    return res.json({ users });
});
router.patch("/:document", async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Dados inválidos", errors: parsed.error.flatten() });
    }
    const { document } = req.params;
    await (0, db_1.updateUserByDocument)(document, {
        name: parsed.data.name,
        email: parsed.data.email,
        phoneNumber: parsed.data.phone_number,
        status: parsed.data.status,
        offerIds: parsed.data.offer_ids,
        externalSignupCompleted: parsed.data.external_signup_completed,
        utmSrc: parsed.data.utm_src,
        webhookCreatedAt: parsed.data.webhook_created_at
    });
    return res.json({ ok: true });
});
router.delete("/:document", async (req, res) => {
    const { document } = req.params;
    await (0, db_1.deleteUserByDocument)(document);
    return res.json({ ok: true });
});
exports.adminUsersRoutes = router;
