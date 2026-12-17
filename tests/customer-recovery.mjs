import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(file, deps, fetch) {
  const api = {};
  const js = ts.transpile(readFileSync("src/"+file+".ts","utf8"),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
  new Function("require","exports","fetch",js)(name => deps[name] ?? require(name),api,fetch);
  return api;
}

process.env.NEXT_PUBLIC_FIREBASE_API_KEY="test-only";
const email="traveler@example.invalid";
const account={localId:"abc",emailVerified:true,email};
const claims={aud:"gene-48cbd",iss:"https://securetoken.google.com/gene-48cbd",sub:"abc",email,email_verified:true,
  auth_time:100,exp:Math.floor(Date.now()/1000)+3600};
const token=()=>"mock."+Buffer.from(JSON.stringify(claims)).toString("base64url")+".mock";
const auth=load("lib/auth/customerFirebase",{},async url=>Response.json(
  url.includes(":lookup")?{users:[account]}:url.includes(":signInWithPassword")?{localId:"abc",idToken:token()}:{}));
let links=0;
const route=load("app/api/auth/session/route",{
  "@/lib/auth/customerFirebase":auth,
  "@/lib/auth/customerIdentity":{linkCustomer:async who=>{assert.equal(who.email,email);links++},customerUser:async()=>({id:"customer"})},
  "@/lib/profile/ensureUserProfile":{ensureUserProfile:async()=>true},
  "@/lib/profile/guestMerge":{readGuestIdentityFromCookieHeader:()=>({}),mergeGuestDataIntoUser:async()=>{}}
});
const origin="https://www.genefortravelers.com";
const login=(from=origin)=>route.POST(new Request(origin+"/api/auth/session",{method:"POST",headers:{
  "content-type":"application/json",origin:from},body:JSON.stringify({email,password:"test-only"})}));
assert.equal((await login("https://example.invalid")).status,403);
for (const patch of [{disabled:true},{emailVerified:false},{validSince:"101"},{localId:"other"}]){
  const old={...account};
  Object.assign(account,patch);
  const res=await login();
  assert.equal(res.status,403);
  assert.equal(res.headers.has("set-cookie"),false);
  for(const k of Object.keys(patch)) delete account[k];
  Object.assign(account,old);
}
assert.equal(links,0);
const ok=await login();
assert.equal(ok.status,200);
assert.equal(links,1);
assert.ok(ok.cookies.get(auth.customerCookie).httpOnly);
assert.ok(ok.cookies.get(auth.customerCookie).secure);
claims.email_verified=false;
assert.equal(await auth.verifiedCustomer(token()),null);

delete process.env.CLOUDINARY_API_KEY;
const storage=load("lib/admin/publicImages",{
  "@/lib/db/client":{prisma:{$transaction:async work=>work({$executeRaw:async()=>1})}},
  "@/lib/content/shared":load("lib/content/shared",{})
});
const upload=data=>storage.uploadAdminImage("destinations",new File([data],"cover.jpg",{type:"image/jpeg"}));
await assert.rejects(upload("not a jpeg"),/INVALID_IMAGE_TYPE/);
await assert.rejects(upload(new Uint8Array(1500001)),/IMAGE_TOO_LARGE/);
assert.match((await upload(Buffer.from("ffd8ff","hex"))).publicUrl,/^\/travel-images\//);
console.log("Customer session and public image checks passed");
