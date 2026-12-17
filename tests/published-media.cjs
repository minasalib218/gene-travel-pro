const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const photos = require("../src/lib/local-images.json");
const cdn = require("../src/lib/cdn-images.json");
const { outputText: cdnCode } = ts.transpileModule(fs.readFileSync("src/lib/cdn-image.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
});
const helpers = {};
new Function("exports", "require", cdnCode)(helpers, () => cdn);
assert.equal(helpers.cdnImage("/images/missing.jpg"), undefined);
for (const [path, target] of Object.entries(cdn)) {
  const data = fs.readFileSync("media-archive" + path);
  const hash = require("node:crypto").createHash("md5").update(data).digest("hex");
  const url = new URL(target);
  assert.equal(url.origin, "https://res.cloudinary.com");
  assert.ok(url.pathname.startsWith("/trw9psan/image/upload/"));
  assert.ok(url.pathname.includes("/gene-travel/static/" + hash + "."));
  assert.equal(helpers.cdnImage(path), target);
}
console.log("Verified Cloudinary archive", Object.keys(cdn).length);
const source = fs.readFileSync("src/lib/published-media.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
});
const mod = {};
new Function("exports", "require", outputText)(mod, (id) => {
  if (id === "./cdn-image") return helpers;
  if (id === "./local-images.json") return photos;
  assert.equal(id, "next/cache");
  return { unstable_cache: (fn) => fn };
});
const root = "https://igqsznadqigliqpxjtez.supabase.co/storage/v1/object/public/";
const url = root + "ready-plans/2026/8/510e6498-fe94-4cbc-a3d6-36628b45d55c.jpg";
const online = mod.resolveMedia(true);
const offline = mod.resolveMedia(false);
assert.equal(online.publicImage(url), url);
assert.match(offline.publicImage(url), /^\/travel-art\//);
const item = { imageUrl: url, deeplink: "https://example.org" };
assert.deepEqual(online.publicItinerary([item], "/backup"), [item]);
assert.equal(offline.publicItinerary([item], "/backup")[0].deeplink, item.deeplink);
for (const [key, path] of Object.entries(photos)) {
  assert.ok(cdn[path] || fs.existsSync("public" + path), path);
  for (const resolver of [online, offline]) {
    assert.equal(decodeURIComponent(resolver.publicImage(root + key)), cdn[path] || path);
  }
}
console.log("Validated local photos", Object.keys(photos).length);
assert.equal(offline.planImage(url, "/cover.jpg"), "/cover.jpg");
assert.equal(online.planImage(url, "/cover.jpg"), url);
assert.equal(offline.publicItinerary({ suggestions: [item] }, "/cover.jpg").suggestions[0].imageUrl, "");
for (const [key, path] of Object.entries(photos)) {
  if (!cdn[path] && /[&+,]/.test(path)) {
    assert.equal(offline.publicImage(root + key), encodeURI(path));
  }
}
