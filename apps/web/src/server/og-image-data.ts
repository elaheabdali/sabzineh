/**
 * The social-share (Open Graph) artwork as an embedded JPEG,
 * split into chunks under `server/og/` (text-only repo pipeline).
 * Served by `app/og.jpg/route.ts`.
 */
import c1 from "./og/chunk-1";
import c2 from "./og/chunk-2";
import c3 from "./og/chunk-3";
import c4 from "./og/chunk-4";
import c5 from "./og/chunk-5";

export const OG_IMAGE_BASE64: string = c1 + c2 + c3 + c4 + c5;
