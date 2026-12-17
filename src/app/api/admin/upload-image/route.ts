import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { uploadAdminImage } from "@/lib/admin/publicImages";
import { adminImageBucketSchema, imageUploadConstraintsLabel } from "@/lib/content/shared";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const admin = await requireAdmin();
  const code = typeof (admin as any)?.code === "string" ? (admin as any).code : "FORBIDDEN";
  if (!admin.ok) return NextResponse.json({ ok: false, code }, { status: 403 });

  try {
    const formData = await req.formData();
    const bucket = adminImageBucketSchema.parse(formData.get("bucket"));
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, code: "FILE_REQUIRED" }, { status: 400 });
    }

    const uploaded = await uploadAdminImage(bucket, file);
    return NextResponse.json({ ok: true, ...uploaded });
  } catch (error: any) {
    const message = error?.message || "UPLOAD_FAILED";
    const code =
      message === "INVALID_IMAGE_TYPE" || message === "IMAGE_TOO_LARGE"
        ? message
        : "UPLOAD_FAILED";
    const friendlyMessage =
      code === "INVALID_IMAGE_TYPE"
        ? `Unsupported image format. Please upload ${imageUploadConstraintsLabel.allowedTypesText}.`
        : code === "IMAGE_TOO_LARGE"
          ? `Image is too large. Please keep it under ${imageUploadConstraintsLabel.maxSizeText}.`
          : message === "MEDIA_FULL" ? "Image storage is full. Use a Cloudinary URL." : "Upload failed. Try a smaller image or a Cloudinary URL.";
    return NextResponse.json({ ok: false, code, message: friendlyMessage }, { status: 400 });
  }
}
