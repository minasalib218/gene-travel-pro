import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { adminImageBucketSchema, imageUploadConstraints } from "@/lib/content/shared";

function matchesType(data: Buffer, mime: string) {
  if (mime === "image/jpeg") return data.subarray(0,3).toString("hex") === "ffd8ff";
  if (mime === "image/png") return data.subarray(0,8).toString("hex") === "89504e470d0a1a0a";
  if (mime === "image/webp") return data.toString("ascii",0,4) === "RIFF" && data.toString("ascii",8,12) === "WEBP";
  return mime === "image/avif" && data.toString("ascii",4,12) === "ftypavif";
}

async function cloudinary(path: string, file: File) {
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!key || !secret) return null;
  const publicId = "gene-travel/" + path;
  const timestamp = String(Math.floor(Date.now()/1000));
  const signature = createHash("sha256").update("public_id="+publicId+"&timestamp="+timestamp+secret).digest("hex");
  const form = new FormData();
  form.set("file",file);
  form.set("api_key",key);
  form.set("timestamp",timestamp);
  form.set("public_id",publicId);
  form.set("signature",signature);
  const response = await fetch("https://api.cloudinary.com/v1_1/trw9psan/image/upload",{
    method:"POST",body:form,signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data.public_id === publicId && typeof data.secure_url === "string" &&
    data.secure_url.startsWith("https://res.cloudinary.com/trw9psan/image/upload/") ? data.secure_url : null;
}

// Only for public editorial media. Never store customer documents here.
export async function uploadAdminImage(bucket: string, file: File) {
  adminImageBucketSchema.parse(bucket);
  if (file.size > imageUploadConstraints.maxBytes) throw new Error("IMAGE_TOO_LARGE");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesType(bytes,file.type)) throw new Error("INVALID_IMAGE_TYPE");
  const id = randomUUID();
  const path = bucket + "/" + id;
  const cdn = await cloudinary(path,file).catch(() => null);
  if (cdn) return {path, bucket, publicUrl:cdn};

  // Bound the fallback to 25 MB across all editors, including concurrent uploads.
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`LOCK TABLE gene_private.public_images IN SHARE ROW EXCLUSIVE MODE`;
    const count = await tx.$executeRaw`
      INSERT INTO gene_private.public_images (id,mime,content)
      SELECT ${id}::uuid,${file.type},${bytes}::bytea
      WHERE (SELECT coalesce(sum(octet_length(content)),0) FROM gene_private.public_images)
        + ${bytes.length} <= 25000000`;
    if (!count) throw new Error("MEDIA_FULL");
  });
  return {path,bucket,publicUrl:"/travel-images/"+id};
}
