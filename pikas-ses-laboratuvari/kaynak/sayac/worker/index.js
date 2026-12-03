const allowedOrigins = new Set([
  "https://sev84.github.io",
  "https://pikas-ses-laboratuvari.sevgibayram84.chatgpt.site",
]);
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxBodyBytes = 512;
const readCounts = "SELECT visits, experiments FROM usage_totals WHERE id = 1";

// D1 executes the three statements below in a single serialized transaction.
// Determine the increment from the previous state before raising the session's flag.
const updateTotals = `
INSERT INTO usage_totals (id, visits, experiments)
VALUES (1,
  COALESCE((SELECT visits FROM usage_totals WHERE id = 1), 0)
    + NOT EXISTS (SELECT 1 FROM usage_sessions WHERE session_key = ?1),
  COALESCE((SELECT experiments FROM usage_totals WHERE id = 1), 0)
    + (?2 AND NOT EXISTS (
      SELECT 1 FROM usage_sessions WHERE session_key = ?1 AND experimented = 1
    ))
)
ON CONFLICT(id) DO UPDATE SET
  visits = excluded.visits,
  experiments = excluded.experiments
WHERE excluded.visits <> usage_totals.visits OR excluded.experiments <> usage_totals.experiments`;
const updateSession = `
INSERT INTO usage_sessions (session_key, experimented) VALUES (?1, ?2)
ON CONFLICT(session_key) DO UPDATE SET experimented = 1
WHERE excluded.experimented = 1 AND usage_sessions.experimented = 0`;

function json(value, status, headers) {
  return Response.json(value, {status, headers});
}

async function readEvent(request) {
  if (!request.body) return {status: 400};
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return {status: 413};
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBodyBytes);
  let length = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (length + value.byteLength > maxBodyBytes) {
        await reader.cancel();
        return {status: 413};
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
    const body = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(buffer.subarray(0, length)));
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 2 || typeof body.sessionId !== "string" ||
        !uuidV4.test(body.sessionId) || !["visit", "experiment"].includes(body.event)) {
      return {status: 400};
    }
    return {value: body};
  } catch {
    return {status: 400};
  } finally {
    reader.releaseLock();
  }
}

function counts(row) {
  return {visits: row?.visits ?? 0, experiments: row?.experiments ?? 0};
}

async function sessionKey(uuid) {
  const bytes = new TextEncoder().encode("pikas-usage-v1:" + uuid.toLowerCase());
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = new Headers({"Cache-Control": "no-store", "Vary": "Origin"});
    if (url.pathname !== "/api/usage") return json({error: "not_found"}, 404, headers);
    if (origin) {
      if (origin !== url.origin && !allowedOrigins.has(origin)) return json({error: "origin"}, 403, headers);
      headers.set("Access-Control-Allow-Origin", origin);
    }
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      headers.set("Access-Control-Max-Age", "600");
      return new Response(null, {status: 204, headers});
    }
    if (!["GET","POST"].includes(request.method)) {
      headers.set("Allow", "GET, POST, OPTIONS");
      return json({error: "method"}, 405, headers);
    }
    try {
      if (request.method === "GET") {
        return json(counts(await env.DB.prepare(readCounts).first()), 200, headers);
      }
      const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      if (type !== "application/json") return json({error: "content_type"}, 415, headers);
      const event = await readEvent(request);
      if (event.status) return json({error: "invalid_event"}, event.status, headers);
      const id = await sessionKey(event.value.sessionId);
      const experimented = Number(event.value.event === "experiment");
      const result = await env.DB.batch([
        env.DB.prepare(updateTotals).bind(id, experimented),
        env.DB.prepare(updateSession).bind(id, experimented),
        env.DB.prepare(readCounts),
      ]);
      return json(counts(result[2].results[0]), 200, headers);
    } catch {
      return json({error: "unavailable"}, 503, headers);
    }
  },
};
