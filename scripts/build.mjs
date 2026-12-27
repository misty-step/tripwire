import { build } from "esbuild";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";

const source = resolve(import.meta.dirname, "../public");
const digest = (data) =>
  createHash("sha256").update(data).digest("hex").slice(0, 16);

// Keep the original URLs for installed versions, shared links and other pages.
// Only the generated, content-addressed paths get immutable caching.
export async function buildSite(out) {
  cpSync(source, out, { recursive: true });
  const shell = new Set(["/"]);
  function emit(name, bytes, version = digest(bytes)) {
    const dir = "/assets/" + version;
    mkdirSync(join(out, dir), { recursive: true });
    const path = dir + "/" + name;
    writeFileSync(join(out, path), bytes);
    shell.add(path);
    return path;
  }
  function file(path) {
    return emit(basename(path), readFileSync(join(source, path)));
  }

  const read = (name) => readFileSync(join(source, name), "utf8");
  let html = read("index.html");
  const styles = [
    ...html.matchAll(/<link rel="stylesheet" href="\/([^"]+)"\s*\/?>\s*/g),
  ];
  if (!styles.length) throw Error("Missing game stylesheets");
  const css = styles.map(([, path]) => `@import "./${path}";`).join("\n");
  const result = await build({
    stdin: { contents: css, loader: "css", resolveDir: source },
    bundle: true,
    write: false,
    minify: true,
    plugins: [
      {
        name: "local-art",
        setup(build) {
          build.onResolve({ filter: /.*/ }, ({ kind, resolveDir, path }) => {
            if (kind !== "url-token") return;
            const input = path.startsWith("/")
              ? join(source, path)
              : resolve(resolveDir, path);
            return {
              path: emit(basename(input), readFileSync(input)),
              external: true,
            };
          });
        },
      },
    ],
  });
  const sheet = emit("game.css", result.outputFiles[0].contents);
  for (const [tag] of styles)
    html = html.replace(
      tag,
      tag === styles[0][0]
        ? `<link rel="stylesheet" href="${sheet}" />\n    `
        : "",
    );

  // Keep the QR generator and passkey client lazy. The entry and its relative
  // imports share a directory whose digest includes every emitted chunk.
  const js = await build({
    entryPoints: [join(source, "app.js")],
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    outdir: out,
    write: false,
  });
  const version = digest(Buffer.concat(js.outputFiles.map((f) => f.contents)));
  for (const chunk of js.outputFiles)
    emit(basename(chunk.path), chunk.contents, version);
  html = html.replace('src="/app.js"', `src="/assets/${version}/app.js"`);
  for (const path of [
    "/manaburn/src/theme-init.js",
    "/bangers/Bangers-Regular.ttf",
    "/mark.svg",
    "/favicon.ico",
  ])
    html = html.replace(`"${path}"`, `"${file(path)}"`);
  writeFileSync(join(out, "index.html"), html);

  // Install precisely the generated game and its public install assets.
  for (const path of [
    "/manifest.webmanifest",
    "/apple-touch-icon.png",
    "/icon-192.png",
    "/icon-512.png",
    "/maskable-512.png",
  ])
    shell.add(path);
  const worker = read("sw.js").replace(
    /const shell = \[[\s\S]*?\];/,
    `const shell = ${JSON.stringify([...shell].sort(), null, 2)};`,
  );
  writeFileSync(
    join(out, "sw.js"),
    worker.replace(
      /const revision = ".*?";/,
      `const revision = "${digest(worker + html)}";`,
    ),
  );
}

if (import.meta.main) {
  const dist = resolve(import.meta.dirname, "../dist");
  rmSync(dist, { recursive: true, force: true });
  await buildSite(dist);
}
