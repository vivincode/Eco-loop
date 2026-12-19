const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function createAbortError(): Error {
  const err = new Error("Operation was aborted.");
  err.name = "AbortError";
  return err;
}

/**
 * Reads a local device URI (`file://` or `content://`) into an `ArrayBuffer`
 * so `@supabase/storage-js` sends raw binary bytes with the explicit `contentType`
 * header instead of falling back to React Native `FormData`/`Blob` (`text/plain`).
 */
export async function readLocalFileAsArrayBuffer(
  localUri: string,
  options?: {
    signal?: AbortSignal;
    maxBytes?: number;
    fileLabel?: string;
  }
): Promise<ArrayBuffer> {
  const signal = options?.signal;
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_FILE_BYTES;
  const fileLabel = options?.fileLabel ?? "Selected image";

  if (signal?.aborted) {
    throw createAbortError();
  }

  let buffer: ArrayBuffer;

  if (typeof XMLHttpRequest !== "undefined") {
    buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;

      const cleanup = () => {
        if (signal && onAbort) {
          signal.removeEventListener("abort", onAbort);
        }
      };

      const onAbort = signal
        ? () => {
            if (settled) return;
            settled = true;
            xhr.abort();
            reject(createAbortError());
          }
        : undefined;

      if (signal && onAbort) {
        signal.addEventListener("abort", onAbort, { once: true });
      }

      xhr.onload = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (xhr.status !== 0 && (xhr.status < 200 || xhr.status >= 300)) {
          reject(new Error(`Unable to read ${fileLabel.toLowerCase()} from device storage.`));
          return;
        }
        if (!(xhr.response instanceof ArrayBuffer)) {
          reject(new Error(`Unable to decode ${fileLabel.toLowerCase()} bytes.`));
          return;
        }
        resolve(xhr.response);
      };

      xhr.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(`Unable to read ${fileLabel.toLowerCase()} from device storage.`));
      };

      xhr.onabort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(createAbortError());
      };

      xhr.responseType = "arraybuffer";
      xhr.open("GET", localUri, true);
      xhr.send(null);
    });
  } else {
    const response = await fetch(localUri, { signal });
    if (!response.ok) {
      throw new Error(`Unable to read ${fileLabel.toLowerCase()} from device storage.`);
    }
    buffer = await response.arrayBuffer();
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  if (buffer.byteLength <= 0) {
    throw new Error(`${fileLabel} file is empty.`);
  }
  if (buffer.byteLength > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`${fileLabel} must be ${maxMb} MB or smaller.`);
  }

  return buffer;
}
