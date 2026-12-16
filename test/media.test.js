import test from "node:test";
import { statSync } from "node:fs";
import assert from "node:assert/strict";
import { serveFilm } from "../media.js";

// Node's TransformStream supports backpressure but has no fixed-length variant.
globalThis.FixedLengthStream ??= class extends TransformStream {
  constructor(length) {
    super({
      transform(chunk, controller) {
        length -= chunk.byteLength;
        controller.enqueue(chunk);
      },
      flush() {
        assert.equal(length, 0);
      },
    });
  }
};

const url = "https://tripwire.test/film/tall.mp4";
const contents = "0123456789";
test("both web editions support probing when the binding omits Content-Length", async () => {
  for (const cut of ["tall", "wide"]) {
    const path = `/film/${cut}.mp4`;
    const { size } = statSync(new URL("../public" + path, import.meta.url));
    const request = new Request(new URL(path, url), {
      headers: { Range: "bytes=0-1" },
    });
    const response = await serveFilm(request, {
      fetch: () => new Response(contents),
    });
    assert.equal(response.headers.get("Content-Range"), `bytes 0-1/${size}`);
    assert.equal(await response.text(), "01");
  }
});
const headers = {
  "Content-Type": "video/mp4",
  "Content-Length": String(contents.length),
  ETag: '"current"',
};

function movie(range, { method = "GET", validator, body = contents } = {}) {
  const request = new Request(url, { method });
  if (range) request.headers.set("Range", range);
  if (validator) request.headers.set("If-Range", validator);
  return serveFilm(request, {
    fetch: () => new Response(method === "HEAD" ? null : body, { headers }),
  });
}

test("a two-byte probe stops reading as soon as both bytes arrive", async () => {
  let reads = 0,
    cancelled = false;
  const body = new ReadableStream(
    {
      pull(controller) {
        reads++;
        controller.enqueue(new Uint8Array([0, 1, 2]));
      },
      cancel() {
        cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  const response = await movie("bytes=0-1", { body });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("Content-Range"), "bytes 0-1/10");
  assert.equal(response.headers.get("Content-Length"), "2");
  assert.deepEqual(
    new Uint8Array(await response.arrayBuffer()),
    new Uint8Array([0, 1]),
  );
  assert.equal(reads, 1);
  assert.equal(cancelled, true);
});

test("seek ranges span chunks, include the final byte and stop at EOF", async () => {
  for (const [range, expected] of [
    ["0-", "0123456789"],
    ["3-6", "3456"],
    ["7-", "789"],
    ["9-99", "9"],
    ["-4", "6789"],
    ["-99", "0123456789"],
  ]) {
    const body = new ReadableStream({
      start(controller) {
        for (const part of ["01", "234", "5678", "9"])
          controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });
    const response = await movie("bytes=" + range, {
      body,
      validator: '"current"',
    });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("Content-Type"), "video/mp4");
    assert.equal(response.headers.get("ETag"), '"current"');
    assert.equal(
      response.headers.get("Content-Length"),
      String(expected.length),
    );
    assert.equal(
      response.headers.get("Content-Range"),
      `bytes ${expected[0]}-${expected.at(-1)}/10`,
    );
    assert.equal(await response.text(), expected);
  }
});

test("unsatisfiable ranges report the movie size without a body", async () => {
  for (const range of ["bytes=10-", "bytes=4-3", "bytes=-0"]) {
    const response = await movie(range);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get("Content-Range"), "bytes */10");
    assert.equal(response.body, null);
  }
});

test("full, unsupported and stale requests keep the original representation", async () => {
  for (const [range, options] of [
    [],
    ["bytes=0-1,3-5"],
    ["bytes=-"],
    ["bytes=2-", { validator: '"old"' }],
    ["bytes=2-", { method: "HEAD" }],
  ]) {
    const response = await movie(range, options);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Accept-Ranges"), "bytes");
    assert.equal(response.headers.get("Content-Length"), "10");
    assert.equal(response.headers.get("Content-Range"), null);
    assert.equal(
      await response.text(),
      options?.method === "HEAD" ? "" : contents,
    );
  }
});

test("native partial responses, conditional hits and errors pass through", async () => {
  for (const status of [206, 304, 404]) {
    const asset = new Response(null, { status });
    const request = new Request(url, { headers: { Range: "bytes=0-1" } });
    assert.equal(await serveFilm(request, { fetch: () => asset }), asset);
  }
});
