import fs from 'node:fs';
import crypto from 'node:crypto';
const result = {};
for(const file of fs.readdirSync("public/images",{recursive:true})){
 if(!/\.(jpg|jpeg|avif|jfif|webp|png)$/i.test(file)) continue;
 const path="public/images/"+file;
 if(!fs.lstatSync(path).isFile()) continue;
 result[file]=crypto.createHash("md5").update(fs.readFileSync(path)).digest('hex');
}
for(const [file,hash] of Object.entries(result))console.log("GENE_ASSET",hash,file);
