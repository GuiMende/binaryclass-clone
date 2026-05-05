"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.liveRoutes = void 0;
const express_1 = require("express");
const router = (0, express_1.Router)();
const WA_GROUP_ID = "120363419882993397@g.us";
const WA_API_BASE = "https://api.gerenciamentolive.online";
function normalizePhone(raw) {
    return raw.replace(/\D/g, "");
}
function buildVariants(digits) {
    const variants = new Set();
    // Already has country code 55
    if (digits.startsWith("55") && digits.length >= 12) {
        variants.add(digits);
        // If 13 digits (55 + 2-digit DDD + 9-digit mobile), also try without the extra 9
        if (digits.length === 13) {
            const ddd = digits.slice(2, 4);
            const rest = digits.slice(4);
            if (rest.startsWith("9") && rest.length === 9) {
                variants.add("55" + ddd + rest.slice(1));
            }
        }
        // If 12 digits (55 + 2-digit DDD + 8-digit), also try with 9 prefix
        if (digits.length === 12) {
            const ddd = digits.slice(2, 4);
            const rest = digits.slice(4);
            if (rest.length === 8) {
                variants.add("55" + ddd + "9" + rest);
            }
        }
    }
    else {
        // No country code — assume Brazilian
        // Could be "DDD + number" (10 or 11 digits) or just "number" (8 or 9 digits)
        if (digits.length === 11) {
            // DDD (2) + 9-digit mobile
            const ddd = digits.slice(0, 2);
            const rest = digits.slice(2);
            variants.add("55" + ddd + rest);
            if (rest.startsWith("9") && rest.length === 9) {
                variants.add("55" + ddd + rest.slice(1));
            }
        }
        else if (digits.length === 10) {
            // DDD (2) + 8-digit (landline or mobile without leading 9)
            const ddd = digits.slice(0, 2);
            const rest = digits.slice(2);
            variants.add("55" + ddd + rest);
            variants.add("55" + ddd + "9" + rest);
        }
    }
    return Array.from(variants);
}
router.post("/check-phone", async (req, res) => {
    const { phone } = req.body;
    if (!phone || typeof phone !== "string") {
        return res.status(400).json({ found: false, message: "Informe o número de telefone." });
    }
    const digits = normalizePhone(phone);
    if (digits.length < 10) {
        return res.status(400).json({ found: false, message: "Número inválido. Informe DDD + número." });
    }
    const variants = buildVariants(digits);
    if (variants.length === 0) {
        return res.status(400).json({ found: false, message: "Número inválido." });
    }
    try {
        const url = `${WA_API_BASE}/group/participants?group_id=${encodeURIComponent(WA_GROUP_ID)}`;
        const response = await fetch(url, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
            console.error("WhatsApp API retornou status", response.status);
            return res.status(502).json({ found: false, message: "Erro ao consultar participantes. Tente novamente." });
        }
        const data = await response.json();
        // Extract phone numbers from participants
        // API format: { results: { participants: [{ phone_number: "556198301189", ... }] } }
        let participantNumbers = [];
        const participants = data?.results?.participants ??
            data?.participants ??
            (Array.isArray(data) ? data : []);
        participantNumbers = participants.map((p) => {
            if (typeof p === "string")
                return p.replace(/@.*$/, "");
            if (p?.phone_number)
                return normalizePhone(String(p.phone_number));
            if (p?.id)
                return String(p.id).replace(/@.*$/, "");
            return "";
        });
        const found = variants.some((v) => participantNumbers.includes(v));
        return res.json({ found });
    }
    catch (error) {
        console.error("Erro ao consultar WhatsApp API", error);
        return res.status(502).json({ found: false, message: "Erro ao consultar participantes. Tente novamente." });
    }
});
exports.liveRoutes = router;
