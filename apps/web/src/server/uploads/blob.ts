/**
 * Vercel Blob upload (Phase 5) — a thin wrapper over the Blob HTTP
 * API, used instead of the @vercel/blob SDK so the dependency graph
 * (and the lockfile) stays untouched. The wire protocol is the one
 * the SDK itself speaks:
 *
 *   PUT https://vercel.com/api/blob/?pathname=<path>
 *   Authorization: Bearer <BLOB_READ_WRITE_TOKEN>
 *   x-content-type: <mime> · x-add-random-suffix: 1
 *   → { url, downloadUrl, pathname, contentType }
 *
 * The token is provisioned automatically when a Blob store is
 * connected to the project in the Vercel dashboard; it never reaches
 * the browser — uploads go through /api/upload.
 */

export type UploadErrorCode = "not-configured" | "upstream" | "invalid-response";

export class UploadError extends Error {
  constructor(public readonly code: UploadErrorCode) {
    super(code);
    this.name = "UploadError";
  }
}

const BLOB_API_URL = process.env.VERCEL_BLOB_API_URL ?? "https://vercel.com/api/blob";

type FetchFn = typeof fetch;

export async function uploadToBlob(
  pathname: string,
  body: Uint8Array,
  contentType: string,
  fetchFn: FetchFn = fetch,
): Promise<string> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new UploadError("not-configured");

  const url = `${BLOB_API_URL}/?pathname=${encodeURIComponent(pathname)}`;
  const response = await fetchFn(url, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      "x-content-type": contentType,
      "x-add-random-suffix": "1",
    },
    body: body as BodyInit,
  }).catch(() => null);
  if (!response || !response.ok) throw new UploadError("upstream");

  const data = (await response.json().catch(() => null)) as { url?: unknown } | null;
  if (!data || typeof data.url !== "string") throw new UploadError("invalid-response");
  return data.url;
}
