import { prisma } from "@/lib/db/client";
import { z } from "zod";

export async function GET(_request:Request,{params}:{params:{id:string}}) {
  if (!z.string().uuid().safeParse(params.id).success) return new Response(null,{status:404});
  const [image] = await prisma.$queryRaw<{mime:string,content:Buffer}[]>`
    SELECT mime,content FROM gene_private.public_images WHERE id=${params.id}::uuid`;
  if (!image) return new Response(null,{status:404});
  return new Response(new Uint8Array(image.content),{headers:{
    "Content-Type":image.mime, "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; sandbox",
    "Vercel-CDN-Cache-Control":"public, s-maxage=2592000",
    "Cache-Control":"public, max-age=31536000, immutable"
  }});
}
