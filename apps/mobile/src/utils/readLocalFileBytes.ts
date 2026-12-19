const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function createAbortError(): Error {
  const err = new Error("Operation was aborted.");
  err.name = "AbortError";
  return err;
}

function readBlobWithFileReader(blob: Blob): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    if (typeof FileReader === "undefined") {
      reject(new Error("FileReader is unavailable in this environment."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to decode image bytes from device blob."));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("Unable to read image blob."));
    };
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Reads a local device URI (`file://` or `content://`) via React Native `fetch`
 * (which uses Android `BlobModule` natively) and converts it to an `ArrayBuffer`
 * so `@supabase/storage-js` uploads raw binary bytes with the explicit
 * `contentType` header instead of `FormData`/`text/plain`.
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

  const response = await fetch(localUri, { signal });
  if (!response.ok) {
    throw new Error(`Unable to read ${fileLabel.toLowerCase()} from device storage.`);
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  let buffer: ArrayBuffer;
  if (typeof response.arrayBuffer === "function") {
    buffer = await response.arrayBuffer();
  } else {
    const blob = await response.blob();
    buffer = await readBlobWithFileReader(blob);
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
