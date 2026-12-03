import { createHash } from "node:crypto";

const allowedOrigins = new Set([
  "https://sev84.github.io",
  "https://pikas-ses-laboratuvari.sevgibayram84.chatgpt.site",
]);
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const numberLimit = 512;

function counts(snapshot) {
  if (!snapshot.exists) return {visits: 0, experiments: 0};
  const {visits, experiments} = snapshot.data();
  if (!Number.isSafeInteger(visits) || !Number.isSafeInteger(experiments) ||
      experiments < 0 || visits < experiments) throw new Error("Invalid totals");
  return {visits, experiments};
}

function readBody(raw) {
  if (!Buffer.isBuffer(raw) || raw.length === 0) return {error: 400};
  if (raw.length > numberLimit) return {error: 413};
  try {
    const body = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(raw));
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 2 || typeof body.sessionId !== "string" ||
        !uuidV4.test(body.sessionId) || !["visit","experiment"].includes(body.event)) {
      return {error: 400};
    }
    return {body};
  } catch {
    return {error: 400};
  }
}

async function record(db, totalsRef, body) {
  const key = createHash("sha256").update("pikas-usage-v1:" + body.sessionId.toLowerCase()).digest("hex");
  const sessionRef = db.collection("pikasUsageSessionsV1").doc(key);
  return db.runTransaction(async tx => {
    const [session, summary] = await tx.getAll(sessionRef, totalsRef);
    const previous = counts(summary);
    const alreadyExperimented = session.exists && session.get("experimented") === true;
    const newExperiment = body.event === "experiment" && !alreadyExperimented;
    if (session.exists && !newExperiment) return previous;
    const updated = {
      visits: previous.visits + Number(!session.exists),
      experiments: previous.experiments + Number(newExperiment),
    };
    tx.set(sessionRef, {experimented: alreadyExperimented || newExperiment});
    tx.set(totalsRef, updated);
    return updated;
  });
}

export function createUsageHandler(openDb) {
  return async function usage(req, res) {
    const origin = req.get("origin");
    res.set("Cache-Control", "no-store").vary("Origin");
    if (req.path !== "/api/usage") return res.status(404).json({error: "not_found"});
    if (origin) {
      const ownOrigin = "https://" + req.get("host");
      if (origin !== ownOrigin && !allowedOrigins.has(origin)) return res.status(403).json({error: "origin"});
      res.set("Access-Control-Allow-Origin", origin);
    }
    if (req.method === "OPTIONS") {
      res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
         .set("Access-Control-Allow-Headers", "Content-Type")
         .set("Access-Control-Max-Age", "600");
      return res.status(204).send("");
    }
    if (!["GET","POST"].includes(req.method)) {
      return res.set("Allow", "GET, POST, OPTIONS").status(405).json({error: "method"});
    }
    try {
      let body;
      if (req.method === "POST") {
        const type = (req.get("content-type") || "").split(";")[0].trim().toLowerCase();
        if (type !== "application/json") return res.status(415).json({error: "content_type"});
        if (Number(req.get("content-length")) > numberLimit) return res.status(413).json({error: "invalid_event"});
        const parsed = readBody(req.rawBody);
        if (parsed.error) return res.status(parsed.error).json({error:"invalid_event"});
        body = parsed.body;
      }
      const db = openDb();
      const ref = db.collection("pikasUsageV1").doc("totals");
      const result = req.method === "POST" ? await record(db, ref, body) : counts(await ref.get());
      return res.status(200).json(result);
    } catch {
      return res.status(503).json({error: "unavailable"});
    }
  };
}
