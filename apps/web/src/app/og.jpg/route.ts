import { OG_IMAGE_BASE64 } from "@/server/og-image-data";

/** Serves the embedded Open Graph banner (1200x630 JPEG). */
export function GET() {
  const bytes = Buffer.from(OG_IMAGE_BASE64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
