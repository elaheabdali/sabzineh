/**
 * Client-side image upload (Phase 5).
 *
 * Sends the file to /api/upload with XMLHttpRequest so the caller
 * gets real upload progress, and resolves with the stored Blob URL.
 * When the server has no Blob storage configured (local dev), it
 * falls back to reading the file as a data: URL — the pre-Phase-5
 * behaviour — so forms keep working everywhere.
 */

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export function uploadImageFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  return new Promise((resolve) => {
    const fallback = () => {
      fileToDataUrl(file).then(resolve, () => resolve(""));
    };
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText) as { url?: unknown };
            if (typeof data.url === "string" && data.url) return resolve(data.url);
          } catch {
            /* fall through to the data-URL fallback */
          }
        }
        fallback();
      };
      xhr.onerror = fallback;
      const form = new FormData();
      form.set("file", file);
      xhr.send(form);
    } catch {
      fallback();
    }
  });
}
