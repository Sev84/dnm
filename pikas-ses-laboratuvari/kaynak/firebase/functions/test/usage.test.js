import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createUsageHandler } from "../usage.js";

class MemoryFirestore {
  rows = new Map();
  tail = Promise.resolve();
  failCommit = false;
  snapshot(key) {
    const data = this.rows.get(key);
    return {exists: !!data, data: () => data, get: field => data?.[field]};
  }
  collection(group) {
    return {doc: id => {
      const path = group + "/" + id;
      return {path, get: async () => this.snapshot(path)};
    }};
  }
  runTransaction(operation) {
    const attempt = this.tail.then(async () => {
      const pending = new Map();
      const result = await operation({
        getAll: async (...refs) => refs.map(ref => this.snapshot(ref.path)),
        set: (ref, value) => pending.set(ref.path, value),
      });
      if (this.failCommit) throw Error("interrupted commit");
      for (const [key, value] of pending) this.rows.set(key, value);
      return result;
    });
    this.tail = attempt.catch(() => {});
    return attempt;
  }
}
const origin = "https://sev84.github.io";
function client(handler, method, obj, headers = {}, path = "/api/usage") {
  const hh = {host: "pikas-usage.example", origin, "content-type": "application/json", ...headers};
  const req = {method, path, get: key => hh[key.toLowerCase()], rawBody:
    obj === undefined ? undefined : Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj))};
  const res = {
    code: 200, headers: {}, body: undefined,
    status(n) {this.code=n;return this;}, set(k,v) {this.headers[k] = v;return this;},
    vary(v) {return this.set("Vary",v);},
    json(v){this.body=v;return this;}, send(v){this.body=v;return this;},
  };
  return Promise.resolve(handler(req,res)).then(() => res);
}
test("persistent totals, duplicate events, experiment-first, failed commits", async () => {
  const db = new MemoryFirestore();
  const run = createUsageHandler(() => db);
  const id1=randomUUID(), id2=randomUUID(), id3=randomUUID();
  const write=(id,ev)=>client(run,"POST",{sessionId:id, event:ev});
  assert.deepEqual((await client(run,"GET")).body,{visits:0,experiments:0});
  assert.deepEqual((await write(id1,"experiment")).body,{visits:1,experiments:1});
  const repeated = await Promise.all(["visit","experiment","visit","experiment"].map(ev=>write(id1.toUpperCase(),ev)));
  for(const r of repeated) assert.deepEqual(r.body,{visits:1,experiments:1});
  assert.deepEqual((await write(id2,"visit")).body,{visits:2,experiments:1});
  assert.deepEqual((await write(id2,"experiment")).body,{visits:2,experiments:2});
  db.failCommit = true;
  assert.equal((await write(id3,"experiment")).code,503);
  db.failCommit = false;
  assert.deepEqual((await client(createUsageHandler(()=>db),"GET")).body,{visits:2,experiments:2});
  assert.deepEqual((await write(id3,"experiment")).body,{visits:3,experiments:3});
  for(const [key, value] of db.rows) {
    if(key.includes("Sessions")) {
      assert.match(key,/^pikasUsageSessionsV1\/[0-9a-f]{64}$/);
      assert.deepEqual(Object.keys(value),["experimented"]);
    }
  }
});
test("request contract and exact CORS",async()=>{
  const fn=createUsageHandler(()=>new MemoryFirestore());
  assert.equal((await client(fn,"OPTIONS")).code,204);
  assert.equal((await client(fn,"GET")).headers["Access-Control-Allow-Origin"],origin);
  assert.equal((await client(fn,"GET",undefined,{origin:"https://pikas-ses-laboratuvari.sevgibayram84.chatgpt.site"})).code,200);
  assert.equal((await client(fn,"GET",undefined,{origin:"https://sev84.github.io.example"})).code,403);
  assert.equal((await client(fn,"GET",undefined,{origin:undefined})).code,200);
  assert.equal((await client(fn,"DELETE")).code,405);
  assert.equal((await client(fn,"POST","{}",{"content-type":"text/plain"})).code,415);
  assert.equal((await client(fn,"POST","x".repeat(513))).code,413);
  assert.equal((await client(fn,"POST","{")).code,400);
  assert.equal((await client(fn,"POST",{sessionId:randomUUID(),event:"visit",location:"absent"})).code,400);
  assert.equal((await client(fn,"POST",{sessionId:"bad",event:"experiment"})).code,400);
  assert.equal((await client(fn,"POST",{sessionId:randomUUID(),event:"click"})).code,400);
  assert.equal((await client(fn,"GET",undefined,{},"/missing")).code,404);
});
