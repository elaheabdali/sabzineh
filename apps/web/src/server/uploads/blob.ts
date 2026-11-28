/**
 * Vercel Blob upload (Phase 5) — a thin wrapper over the Blob HTTP
 * API, used instead of the @vercel/blob SDK so the dependency graph
 * (and the lockfile) stays untouched. The wire protocol is the one
 * the SDK itself speaks:
 *
 *   PUT https://vercel.com/api/blob/?pathname=<path>
 *   Authorization: Bearer <credential>
 *   x-content-type: <mime> · x-add-random-suffix: 1
 *   → { url, downloadUrl, pathname, contentType }
 *
 * Two credential modes, resolved in the SDK's own order:
 *  1. BLOB_READ_WRITE_TOKEN — the classic static token (code that
 *     runs outside Vercel).
 *  2. Vercel OIDC — the dashboard's current default when a store is
 *     connected: Vercel injects a short-lived VERCEL_OIDC_TOKEN into
 *     the runtime and the store is identified by BLOB_STORE_ID,
 *     sent as the `x-vercel-blob-store-id` header (the SDK strips
 *     the `store_` prefix). No static secret exists in this mode.
 *
 * Credentials never reach the browser — uploads go through
 * /api/upload.
 */

export type UploadErrorCode = "not-configured" | "upstream" | "invalid-response";

export class UploadError extends Error {
  constructor(
    public readonly code: UploadErrorCode,
    public readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "UploadError";
  }
}

const BLOB_API_URL = process.env.VERCEL_BLOB_API_URL ?? "https://vercel.com/api/blob";

type FetchFn = typeof fetch;

interface BlobAuth {
  bearer: string;
  storeIdHeader?: string;
}

function resolveBlobAuth(requestOidcToken?: string): BlobAuth | null {
  const readWrite = process.env.BLOB_READ_WRITE_TOKEN;
  if (readWrite) return { bearer: readWrite };

  // In production the OIDC token arrives on the x-vercel-oidc-token
  // request header (the env var is only a fallback) — exactly how
  // @vercel/oidc's getVercelOidcToken resolves it for the SDK.
  const oidc = requestOidcToken ?? process.env.VERCEL_OIDC_TOKEN;
  const storeId = process.env.BLOB_STORE_ID;
  if (oidc && storeId) {
    return {
      bearer: oidc,
      storeIdHeader: storeId.startsWith("store_") ? storeId.slice("store_".length) : storeId,
    };
  }
  return null;
}

export async function uploadToBlob(
  pathname: string,
  body: Uint8Array,
  contentType: string,
  fetchFn: FetchFn = fetch,
  requestOidcToken?: string,
): Promise<string> {
  const auth = resolveBlobAuth(requestOidcToken);
  if (!auth) throw new UploadError("not-configured");

  const url = `${BLOB_API_URL}/?pathname=${encodeURIComponent(pathname)}`;
  const response = await fetchFn(url, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${auth.bearer}`,
      ...(auth.storeIdHeader ? { "x-vercel-blob-store-id": auth.storeIdHeader } : {}),
      // The current Blob API expects the SDK's protocol version and
      // an explicit access level; without them OIDC-mode PUTs fail.
      "x-api-version": "13",
      "x-vercel-blob-access": "public",
      "x-content-type": contentType,
      "x-add-random-suffix": "1",
    },
    body: body as BodyInit,
  }).catch(() => null);
  if (!response) throw new UploadError("upstream", "network-error");
  if (!response.ok) {
    // Surface the Blob API's own error code — without it a failed
    // upload is undebuggable from the client side.
    const detail = await response
      .json()
      .then((d: { error?: { code?: unknown; message?: unknown } }) =>
        [response.status, d?.error?.code, d?.error?.message].filter(Boolean).join(" "),
      )
      .catch(() => String(response.status));
    throw new UploadError("upstream", detail);
  }

  const data = (await response.json().catch(() => null)) as { url?: unknown } | null;
  if (!data || typeof data.url !== "string") throw new UploadError("invalid-response");
  return data.url;
}
