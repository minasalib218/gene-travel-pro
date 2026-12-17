import { NextResponse } from "next/server";
import { cdnImage } from "@/lib/cdn-image";

// Keep previously shared links to archived travel photos working.
// Only exact entries in the verified manifest can redirect.
export function GET(_request: Request, { params }: { params: { path: string[] } }) {
  const target = cdnImage("/images/" + params.path.join("/"));
  return target ? NextResponse.redirect(target, 307) : new NextResponse(null, { status: 404 });
}
