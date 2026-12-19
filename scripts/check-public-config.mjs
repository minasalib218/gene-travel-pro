// Report only filenames and variable names. Never print values or matching lines.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const issues = new Set();
const privateName = /(?:SERVICE_ROLE|SECRET|PRIVATE_KEY|SIGNING_KEY|ENCRYPTION_KEY|DATABASE_URL|POSTGRES_.*URL|PASSWORD|ACCESS_TOKEN|REFRESH_TOKEN|OPENAI_API_KEY|CLOUDINARY_API_KEY)/i;
const forbidden = /(?:^|\/)(?:\.env[^/]*|[^/]+\.env(?:\..*)?|[^/]*firebase-adminsdk[^/]*\.json|[^/]*service-account[^/]*\.json|[^/]+\.(?:pem|p12|pfx|key|dump|bak))$/i;
const secrets = [];
for (const [name,value] of Object.entries(process.env)) {
  if (!value) continue;
  if (name.startsWith("NEXT_PUBLIC_") && privateName.test(name)) issues.add("unsafe public variable: " + name);
  if (!name.startsWith("NEXT_PUBLIC_") && (privateName.test(name) || /^(?:AMADEUS_API_KEY|TRAVELPAYOUTS_TOKEN|OPENWEATHER_KEY)$/.test(name)) && value.length >= 16) {
    secrets.push([name,Buffer.from(value)]);
  }
}
function inspect(name) {
  if (forbidden.test(name)) issues.add("excluded file: "+name);
  if (!/\.(?:[cm]?js|ts|tsx|jsx|html?|json|map|txt|xml|css|svg|md|yml|yaml|sql|rsc|body)$/i.test(name) && name !== ".env.example") return;
  const data=readFileSync(name);
  if (secrets.some(([,value])=>data.includes(value))) issues.add("private value in "+name);
  const source=data.toString("utf8");
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bsb_secret_[a-zA-Z0-9_-]{20,}|\bgh[pousr]_[a-zA-Z0-9]{32,}/.test(source)) issues.add("credential pattern in "+name);
  for (const token of source.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) || []) {
    try { if (JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString()).role==="service_role") issues.add("service key in "+name); } catch {}
  }
}
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const item of readdirSync(dir,{withFileTypes:true})) {
    const file=join(dir,item.name);
    if (item.isDirectory()) walk(file);
    else if (item.isFile()) inspect(file);
    else if (item.isSymbolicLink() && file.startsWith("public/")) issues.add("public symlink: "+file);
  }
}
if (process.argv.includes("--output")) {
  walk(".next/static");
  // Only inspect rendered output, never private server modules.
  if (existsSync(".next/server/app")) for (const file of readdirSync(".next/server/app",{recursive:true})) {
    if (/\.(?:html|rsc|body)$/.test(file)) inspect(join(".next/server/app",file));
  }
} else {
  if (existsSync(".git/HEAD") && existsSync(".git/index")) {
    const tracked=execFileSync("git",["ls-files","-z"],{encoding:"utf8",maxBuffer:16000000}).split("\0");
    for(const path of tracked) if (path !== ".env.example" && forbidden.test(path)) issues.add("tracked private file: "+path);
  }
  // Managed builds can omit Git metadata. Check the actual checkout as well.
  for (const item of readdirSync(".", {withFileTypes:true})) {
    if (item.isFile() && forbidden.test(item.name) && item.name !== ".env.example" && process.env.VERCEL === "1" && ![".env.production.local",".env.local"].includes(item.name)) issues.add("private deployment file: "+item.name);
  }
  for (const dir of ["public","src","scripts","prisma","tests",".github"]) walk(dir);
  for (const file of [".env.example","next.config.js","middleware.ts","vercel.json"]) if (existsSync(file)) inspect(file);
}
if (issues.size) {
  for (const issue of issues) console.error("Configuration guard:",issue);
  process.exitCode=1;
} else console.log("Public configuration checks passed.");
