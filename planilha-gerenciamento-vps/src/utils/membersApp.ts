function normalizeHashPath(path = "/login") {
  const trimmed = path.trim();
  if (!trimmed) return "#/login";
  if (trimmed.startsWith("#")) return trimmed;
  return `#${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}

function getDefaultMembersAppBase() {
  if (typeof window !== "undefined") {
    const url = new URL(window.location.href);

    if (url.port === "3002") {
      url.port = "3001";
    }

    url.pathname = "/";
    url.search = "";
    url.hash = "";

    return `${url.origin}/`;
  }

  return "http://localhost:3001/";
}

export function getMembersAppUrl(path = "/login") {
  const configuredBase = import.meta.env.VITE_MEMBERS_APP_URL?.trim();
  const base = (configuredBase || getDefaultMembersAppBase()).replace(/\/+$/, "");
  const normalizedHash = normalizeHashPath(path);

  if (base.includes("#")) {
    return `${base.replace(/#.*$/, "")}${normalizedHash}`;
  }

  return `${base}${normalizedHash}`;
}

