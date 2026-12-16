// Run with node --experimental-strip-types tests/firebase-admin.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as sessions from "../src/lib/admin/adminSession.ts";
const require = createRequire(import.meta.url);
process.env.GENE_ADMIN_SESSION_SECRET = crypto.randomUUID() + crypto.randomUUID();
process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "test-only";
const source = readFileSync("src/app/api/admin/login/route.ts","utf8");
const js = ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
const id = crypto.randomUUID();
const user = {email:"owner@example.com", localId:"test",emailVerified:true};
let profile = id;
let result = {localId:"test", idToken:"mock"};
const api = {};
const modules = {
  "@/lib/admin/adminSession":sessions,
  "@/lib/admin/firebaseAdmin":{activeAdmin:async email => email === user.email ? profile : null}
};
const fakeFetch = async url => Response.json(url.includes(":lookup") ? {users:[user]} :
    url.includes(":sendOobCode") ? {} : result);
new Function("require","exports","fetch",js)(name=>modules[name] ?? require(name),api,fakeFetch);
const submit = (origin="https://example.com") => api.POST(new Request("https://example.com/api/admin/login",{
  method:"POST",headers:{"content-type":"application/json",origin},
  body:JSON.stringify({email:"owner@example.com",password:"dummy"})
}));
async function reject(response,status) {
  assert.equal(response.status,status);
  assert.equal(response.headers.has("set-cookie"),false);
}
await reject(await submit("https://other.example"),403);
profile = null;
await reject(await submit(),403);
profile = id;
user.emailVerified = false;
await reject(await submit(),403);
user.emailVerified = true;
user.disabled = true;
await reject(await submit(),403);
user.disabled = false;
const ok = await submit();
assert.equal(ok.status,200);
const cookie = ok.cookies.get(sessions.adminCookie);
assert.ok(cookie.secure && cookie.httpOnly && cookie.sameSite === "strict");
assert.equal(await sessions.readAdminSession(cookie.value),id);
assert.equal(await sessions.readAdminSession(cookie.value.replace(id,crypto.randomUUID())),null);
const now = Date.now;
Date.now = () => now() + 3600000;
assert.equal(await sessions.readAdminSession(cookie.value),null);
Date.now = now;
result = {error:{message:"INVALID_LOGIN_CREDENTIALS"}};
await reject(await submit(),401);
console.log("Admin checks passed");
