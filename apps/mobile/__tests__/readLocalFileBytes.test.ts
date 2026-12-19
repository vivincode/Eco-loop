/// <reference types="jest" />
/// <reference types="node" />

import { readLocalFileAsArrayBuffer } from "@/utils/readLocalFileBytes";

describe("readLocalFileAsArrayBuffer", () => {
  const originalFetch = globalThis.fetch;
  const originalXhr = (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalXhr === undefined) {
      delete (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
    } else {
      (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = originalXhr;
    }
    jest.restoreAllMocks();
  });

  it("reads local bytes as ArrayBuffer via XHR fallback-safe path and validates size", async () => {
    delete (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
    const sample = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      arrayBuffer: async () => sample,
    })) as unknown as typeof fetch;

    const result = await readLocalFileAsArrayBuffer("file:///tmp/test.jpg", {
      maxBytes: 1024,
      fileLabel: "Scan image",
    });
    expect(result).toBeInstanceOf(ArrayBuffer);
    expect(result.byteLength).toBe(4);
  });

  it("rejects empty and oversized files", async () => {
    delete (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(0),
    })) as unknown as typeof fetch;

    await expect(
      readLocalFileAsArrayBuffer("file:///tmp/empty.jpg", {
        fileLabel: "Scan image",
      })
    ).rejects.toThrow("Scan image file is empty.");

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(2048),
    })) as unknown as typeof fetch;

    await expect(
      readLocalFileAsArrayBuffer("file:///tmp/large.jpg", {
        maxBytes: 1024,
        fileLabel: "Scan image",
      })
    ).rejects.toThrow("Scan image must be");
  });

  it("rejects immediately when AbortSignal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      readLocalFileAsArrayBuffer("file:///tmp/test.jpg", {
        signal: controller.signal,
      })
    ).rejects.toThrow("Operation was aborted.");
  });
});
