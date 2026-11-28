import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/guards";
import { uploadToBlob, UploadError } from "@/server/uploads/blob";

/**
 * Image upload (Phase 5): authenticated users POST one image as
 * multipart form data; the file is stored in Vercel Blob and the
 * public URL comes back. Product and banner forms store that URL
 * instead of a data: URL. When no Blob token is configured the
 * client falls back to the old data-URL path (local dev).
 */

const MAX_BYTES = 5 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "missing-file" }, { status: 400 });
  }
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) return NextResponse.json({ error: "unsupported-type" }, { status: 400 });
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "invalid-size" }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const pathname = `uploads/${session.id}/${crypto.randomUUID()}.${ext}`;
  try {
    // Vercel OIDC: the token rides on this request's context header.
    const oidcToken = request.headers.get("x-vercel-oidc-token") ?? undefined;
    const url = await uploadToBlob(pathname, bytes, file.type, fetch, oidcToken);
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof UploadError && error.code === "not-configured") {
      return NextResponse.json({ error: "not-configured" }, { status: 503 });
    }
    console.error("upload failed", error);
    return NextResponse.json(
      {
        error: "upload-failed",
        detail: error instanceof UploadError ? error.detail : undefined,
      },
      { status: 502 },
    );
  }
}
