"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enforceHttps = enforceHttps;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);
function enforceHttps(raw) {
    if (raw === null || raw === undefined)
        return null;
    const trimmed = raw.trim();
    if (!trimmed)
        return null;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith("mailto:"))
        return trimmed;
    if (lower.startsWith("tel:"))
        return trimmed;
    const isRelative = trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../");
    if (isRelative)
        return trimmed;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:")
            return trimmed;
        const host = parsed.hostname.toLowerCase();
        if (LOCAL_HOSTS.has(host))
            return trimmed;
        parsed.protocol = "https:";
        return parsed.toString();
    }
    catch {
        return trimmed.replace(/^http:\/\//i, "https://");
    }
}
