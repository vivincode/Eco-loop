/// <reference types="jest" />
/// <reference types="node" />

import { readLocalFileAsArrayBuffer } from "@/utils/readLocalFileBytes";

describe("readLocalFileAsArrayBuffer", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("reads local bytes via fetch().arrayBuffer() and validates size", async () => {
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

  it("falls back to response.blob() + FileReader when response.arrayBuffer is absent", async () => {
    const expected = new Uint8Array([1, 2, 3, 4, 5]).buffer;
    const fakeBlob = new Blob([expected], { type: "image/jpeg" });

    (globalThis as { FileReader?: unknown }).FileReader = class MockFileReader {
      result: ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsArrayBuffer() {
        this.result = expected;
        this.onload?.();
      }
    };

    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      blob: async () => fakeBlob,
    })) as unknown as typeof fetch;

    const result = await readLocalFileAsArrayBuffer("content://media/1", {
      maxBytes: 1024,
      fileLabel: "Scan image",
    });
    expect(result.byteLength).toBe(5);
    delete (globalThis as { FileReader?: unknown }).FileReader;
  });

  it("rejects empty, failed, and oversized files", async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 404,
    })) as unknown as typeof fetch;

    await expect(
      readLocalFileAsArrayBuffer("file:///tmp/missing.jpg", {
        fileLabel: "Scan image",
      })
    ).rejects.toThrow("Unable to read scan image from device storage.");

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
