import authBootstrap from "./api/auth-bootstrap.js";
import authConfig from "./api/auth-config.js";
import authLogin from "./api/auth-login.js";
import authLogout from "./api/auth-logout.js";
import authSession from "./api/auth-session.js";
import dashboardSummary from "./api/dashboard-summary.js";
import fallecidoDelete from "./api/fallecido-delete.js";
import historicalImport from "./api/historical-import.js";
import recordCreate from "./api/record-create.js";
import recordUpdate from "./api/record-update.js";
import vaultPhoto from "./api/vault-photo.js";
import vaults from "./api/vaults.js";
import r2Storage from "./api/_lib/r2-storage.js";

const { setR2Bucket } = r2Storage;

const API_ROUTES = {
    "/api/auth-bootstrap": authBootstrap,
    "/api/auth-config": authConfig,
    "/api/auth-login": authLogin,
    "/api/auth-logout": authLogout,
    "/api/auth-session": authSession,
    "/api/dashboard-summary": dashboardSummary,
    "/api/fallecido-delete": fallecidoDelete,
    "/api/historical-import": historicalImport,
    "/api/record-create": recordCreate,
    "/api/record-update": recordUpdate,
    "/api/vault-photo": vaultPhoto,
    "/api/vaults": vaults
};

const MAX_JSON_BODY_BYTES = 6 * 1024 * 1024;

function createLegacyRequest(request, url, body) {
    const headers = Object.fromEntries(request.headers.entries());
    headers.host = url.host;

    return {
        method: request.method,
        url: request.url,
        headers,
        query: Object.fromEntries(url.searchParams.entries()),
        body
    };
}

function createLegacyResponse() {
    const headers = new Headers();
    let statusCode = 200;
    let responseBody = null;

    const response = {
        status(code) {
            statusCode = Number(code) || 200;
            return response;
        },
        setHeader(name, value) {
            const key = String(name);
            if (Array.isArray(value)) {
                headers.delete(key);
                for (const item of value) headers.append(key, String(item));
            } else if (value !== undefined && value !== null) {
                headers.set(key, String(value));
            }
            return response;
        },
        getHeader(name) {
            return headers.get(String(name));
        },
        json(value) {
            if (!headers.has("Content-Type")) {
                headers.set("Content-Type", "application/json; charset=utf-8");
            }
            responseBody = JSON.stringify(value);
            return response;
        },
        send(value) {
            responseBody = value === undefined ? null : value;
            return response;
        },
        end(value) {
            responseBody = value === undefined ? null : value;
            return response;
        },
        toResponse() {
            if (!headers.has("X-Content-Type-Options")) {
                headers.set("X-Content-Type-Options", "nosniff");
            }
            return new Response(responseBody, {
                status: statusCode,
                headers
            });
        }
    };

    return response;
}

async function readRequestBody(request) {
    if (["GET", "HEAD"].includes(request.method)) return undefined;

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_JSON_BODY_BYTES) {
        throw new Error("La solicitud supera el tamaño máximo permitido.");
    }

    const raw = await request.text();
    if (!raw) return undefined;

    const byteLength = new TextEncoder().encode(raw).byteLength;
    if (byteLength > MAX_JSON_BODY_BYTES) {
        throw new Error("La solicitud supera el tamaño máximo permitido.");
    }

    try {
        return JSON.parse(raw);
    } catch {
        return raw;
    }
}

async function handleApi(request, env, url) {
    const handler = API_ROUTES[url.pathname.replace(/\/$/, "")];

    if (url.pathname === "/api/health") {
        return Response.json({
            ok: true,
            service: "lapis-cloudflare",
            timestamp: new Date().toISOString()
        }, {
            headers: {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff"
            }
        });
    }

    if (!handler) {
        return Response.json(
            { error: "Ruta API no encontrada." },
            { status: 404, headers: { "Cache-Control": "no-store" } }
        );
    }

    let body;
    try {
        body = await readRequestBody(request);
    } catch (error) {
        return Response.json(
            { error: error.message || "No se pudo leer la solicitud." },
            { status: 413, headers: { "Cache-Control": "no-store" } }
        );
    }

    // Las rutas existentes conservan process.env mediante nodejs_compat.
    // El binding apunta al bucket R2 existente: no crea ni migra objetos.
    setR2Bucket(env.LAPIS_PHOTOS || null);

    const req = createLegacyRequest(request, url, body);
    const res = createLegacyResponse();

    try {
        await handler(req, res);
        return res.toResponse();
    } catch (error) {
        console.error("LAPIS API error:", url.pathname, error?.message || error);
        return Response.json(
            { error: "No fue posible completar la solicitud." },
            {
                status: 500,
                headers: {
                    "Cache-Control": "no-store",
                    "X-Content-Type-Options": "nosniff"
                }
            }
        );
    }
}

// Module Worker entry point required by Cloudflare's Node.js compatibility layer.
export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
            return handleApi(request, env, url);
        }

        if (!env.ASSETS) {
            return new Response("LAPIS static assets binding is not configured.", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" }
            });
        }

        return env.ASSETS.fetch(request);
    }
};
