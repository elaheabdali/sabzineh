import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadToBlob, UploadError } from "./blob";

const ORIGINAL_TOKEN = process.env.BLOB_READ_WRITE_TOKEN;

afterEach(() => {
  if (ORIGINAL_TOKEN === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
  else process.env.BLOB_READ_WRITE_TOKEN = ORIGINAL_TOKEN;
});

describe("uploadToBlob", () => {
  it("refuses when no Blob token is configured", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    await expect(uploadToBlob("uploads/x.png", new Uint8Array([1]), "image/png")).rejects.toMatchObject({
      code: "not-configured",
    });
    await expect(
      uploadToBlob("uploads/x.png", new Uint8Array([1]), "image/png"),
    ).rejects.toBeInstanceOf(UploadError);
  });

  it("PUTs to the Blob API with the token and returns the public URL", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_secret";
    const fetchFn = vi.fn(async () => ({
      ok: true,
      json: async () => ({ url: "https://store.public.blob.vercel-storage.com/uploads/x-abc.png" }),
    })) as unknown as typeof fetch;

    const url = await uploadToBlob("uploads/u1/pic.png", new Uint8Array([1, 2]), "image/png", fetchFn);
    expect(url).toContain("blob.vercel-storage.com");

    const [calledUrl, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(calledUrl)).toContain("pathname=uploads%2Fu1%2Fpic.png");
    expect(init.method).toBe("PUT");
    expect(init.headers.authorization).toBe(`Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`);
    expect(init.headers["x-content-type"]).toBe("image/png");
    expect(init.headers["x-add-random-suffix"]).toBe("1");
  });

  it("authenticates with Vercel OIDC + store id when no static token exists", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    process.env.VERCEL_OIDC_TOKEN = "oidc-test-token";
    process.env.BLOB_STORE_ID = "store_AbC123";
    try {
      const fetchFn = vi.fn(async () => ({
        ok: true,
        json: async () => ({ url: "https://store.public.blob.vercel-storage.com/uploads/x-abc.png" }),
      })) as unknown as typeof fetch;

      const url = await uploadToBlob("uploads/u1/pic.png", new Uint8Array([1]), "image/png", fetchFn);
      expect(url).toContain("blob.vercel-storage.com");

      const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(init.headers.authorization).toBe("Bearer oidc-test-token");
      // The SDK strips the store_ prefix before sending the header.
      expect(init.headers["x-vercel-blob-store-id"]).toBe("AbC123");
    } finally {
      delete process.env.VERCEL_OIDC_TOKEN;
      delete process.env.BLOB_STORE_ID;
    }
  });

  it("accepts the OIDC token from the request header (production path)", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.VERCEL_OIDC_TOKEN;
    process.env.BLOB_STORE_ID = "store_XyZ789";
    try {
      const fetchFn = vi.fn(async () => ({
        ok: true,
        json: async () => ({ url: "https://store.public.blob.vercel-storage.com/uploads/x-abc.png" }),
      })) as unknown as typeof fetch;

      await uploadToBlob("uploads/u1/pic.png", new Uint8Array([1]), "image/png", fetchFn, "header-oidc-token");
      const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(init.headers.authorization).toBe("Bearer header-oidc-token");
      expect(init.headers["x-vercel-blob-store-id"]).toBe("XyZ789");
    } finally {
      delete process.env.BLOB_STORE_ID;
    }
  });

  it("maps upstream failures to an UploadError", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_secret";
    const fetchFn = vi.fn(async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    await expect(
      uploadToBlob("uploads/x.png", new Uint8Array([1]), "image/png", fetchFn),
    ).rejects.toMatchObject({ code: "upstream" });
  });
});
