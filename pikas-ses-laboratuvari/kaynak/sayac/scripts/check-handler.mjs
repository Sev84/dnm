import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const moduleText = readFileSync(new URL("../worker/index.js", import.meta.url));
const {default: worker} = await import("data:text/javascript;base64," + moduleText.toString("base64"));
const folder = mkdtempSync(join(tmpdir(), "pikas-test-"));
const databasePath = join(folder, "test.sqlite");
let sqlite = new DatabaseSync(databasePath);
const migrationDir = new URL("../drizzle/", import.meta.url);
for (const f of readdirSync(migrationDir).filter(f => f.endsWith(".sql")).sort()) {
  sqlite.exec(readFileSync(new URL(f, migrationDir), "utf8"));
}
function prepare(sql, args = []) {
  // Node's named ?1/?2 bindings are mapped in position order as D1.bind does.
  const compiled = sqlite.prepare(sql.replaceAll("?1", ":first").replaceAll("?2", ":second"));
  const values = args.length ? [{first: args[0], second: args[1]}] : [];
  return {
    bind(...bound) {return prepare(sql, bound);},
    first() {return compiled.get(...values);},
    run() {return {results: compiled.all(...values)};},
  };
}
let failMidway = false;
const env = {DB: {prepare, batch(statements) {
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    const data = statements.map((query, n) => {
      if (failMidway && n === 1) throw Error("injected interruption");
      return query.run();
    });
    sqlite.exec("COMMIT");return data;
  } catch (error) {sqlite.exec("ROLLBACK"); throw error;}
}}};
const url = "https://counter.example/api/usage";
const origin = "https://sev84.github.io";
const session = crypto.randomUUID();
function call(method, body, extra = {}, path = url) {
  const headers = {origin, ...extra};
  return worker.fetch(new Request(path, {method, headers, body}), env);
}
function event(sessionId, eventName, more) {
  return call("POST", JSON.stringify({sessionId, event: eventName, ...more}), {"content-type": "application/json"});
}
try {
  const initial = await call("GET");
  assert.equal(initial.headers.get("Access-Control-Allow-Origin"), origin);
  assert.deepEqual(await initial.json(), {visits: 0, experiments: 0});
  assert.equal((await call("GET", undefined, {origin: "https://other.github.io"})).status, 403);
  assert.equal((await call("POST", "{}", {"content-type":"text/plain"})).status, 415);
  assert.equal((await call("POST", "x".repeat(700), {"content-type":"application/json"})).status, 413);
  assert.equal((await event("bad", "visit")).status, 400);
  assert.equal((await event(session, "bogus")).status, 400);
  assert.equal((await event(session, "visit", {name:"unaccepted_field"})).status, 400);
  assert.equal((await call("DELETE")).status, 405);
  assert.equal((await call("GET", undefined, {}, url + "/missing")).status, 404);
  assert.equal((await call("OPTIONS")).status, 204);
  assert.deepEqual(await (await event(session, "experiment")).json(), {visits:1, experiments:1});
  const mixed = await Promise.all(["visit","experiment","experiment","visit"].map(e => event(session.toUpperCase(),e)));
  for (const r of mixed) assert.deepEqual(await r.json(), {visits:1, experiments:1});
  const other = crypto.randomUUID();
  assert.deepEqual(await (await event(other, "visit")).json(), {visits:2, experiments:1});
  sqlite.close(); sqlite = new DatabaseSync(databasePath);
  assert.deepEqual(await (await event(other, "experiment")).json(), {visits:2, experiments:2});
  const third = crypto.randomUUID();
  failMidway = true; assert.equal((await event(third, "experiment")).status,503);
  failMidway = false;
  assert.deepEqual(await (await call("GET")).json(), {visits:2, experiments:2});
  assert.deepEqual(await (await event(third,"experiment")).json(), {visits:3, experiments:3});
  const persisted = sqlite.prepare("SELECT * FROM usage_sessions").all();
  assert.equal(persisted.length,3);
  for(const r of persisted) assert.match(r.session_key, /^[0-9a-f]{64}$/);
  console.log("Passed: schema, empty/read counts, event-first, replay, rollback, DB reopen, new sessions, input checks and exact CORS.");
} finally {
  sqlite.close(); rmSync(folder, {recursive:true, force:true});
}
