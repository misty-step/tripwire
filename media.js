// The Assets binding can omit Content-Length until the response reaches
// the wire. Tests pin these fallbacks to the two files in this deployment.
const lengths = { "/film/tall.mp4": 8289435, "/film/wide.mp4": 12430193 };

// Static Assets can return the whole film even for Safari's two-byte probe.
// Breaking out of the iterator cancels the rest of the upstream transfer.
async function copyRange(body, writer, start, end) {
  let offset = 0;
  try {
    for await (const chunk of body) {
      const next = offset + chunk.byteLength;
      if (next > start)
        await writer.write(
          chunk.subarray(Math.max(0, start - offset), end + 1 - offset),
        );
      if (next > end) break;
      offset = next;
    }
    await writer.close();
  } catch (error) {
    await writer.abort(error);
  }
}

export async function serveFilm(request, assets) {
  const asset = await assets.fetch(request);
  if (asset.status !== 200) return asset;
  const headers = new Headers(asset.headers);
  const size = Number(
    headers.get("Content-Length") ?? lengths[new URL(request.url).pathname],
  );
  if (
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    headers.has("Content-Encoding")
  )
    return asset;

  headers.set("Accept-Ranges", "bytes");
  // A replay can reuse this download without adding it to the offline shell.
  headers.set("Cache-Control", "private, max-age=3600");
  headers.set("Content-Length", String(size));
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("Range"));
  const validator = request.headers.get("If-Range");
  if (
    request.method !== "GET" ||
    !range ||
    (!range[1] && !range[2]) ||
    (validator &&
      (validator.startsWith("W/") || validator !== headers.get("ETag")))
  )
    return new Response(asset.body, { headers });

  const [, first, last] = range;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
  if (start > end) {
    await asset.body.cancel();
    return new Response(null, {
      status: 416,
      headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes */${size}` },
    });
  }

  const length = end - start + 1;
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(length));
  if (length === size)
    return new Response(asset.body, { status: 206, headers });

  // Workers derives Content-Length from the stream, ignoring a manual value.
  const { readable, writable } = new FixedLengthStream(length);
  void copyRange(asset.body, writable.getWriter(), start, end);
  return new Response(readable, { status: 206, headers });
}
