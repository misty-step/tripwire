import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { routeRequest } from "../router.js";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));

test("standalone /privacy and /terms pages match Tripwire theme, studio baseline, and real product", () => {
  const privacy = read("public/privacy.html");
  const terms = read("public/terms.html");

  for (const [name, html, title] of [
    ["privacy.html", privacy, "Privacy Policy · Tripwire"],
    ["terms.html", terms, "Terms of Service · Tripwire"],
  ]) {
    assert.ok(html.includes(`<title>${title}</title>`), `${name} title`);
    assert.ok(html.includes('name="color-scheme" content="light dark"'), `${name} color-scheme`);
    assert.ok(html.includes('src="/manaburn/src/theme-init.js"'), `${name} theme-init`);
    assert.ok(html.includes('href="/manaburn/src/manaburn.css"'), `${name} manaburn.css`);
    assert.ok(html.includes('href="/blurt.css"'), `${name} blurt.css`);
    assert.ok(html.includes('href="/legal.css"'), `${name} legal.css`);
    assert.ok(html.includes("Misty Step"), `${name} operator`);
    assert.ok(html.includes("hello@mistystep.io"), `${name} contact email`);
    assert.ok(html.includes('href="/"'), `${name} home link`);
  }

  // Privacy policy reflects Tripwire's real product and honest deletion wording.
  assert.match(privacy, /guest/i);
  assert.match(privacy, /email sign-in link/i);
  assert.match(privacy, /passkey/i);
  assert.match(privacy, /Better Auth/i);
  assert.match(privacy, /Cloudflare D1/i);
  assert.match(privacy, /display handle/i);
  assert.match(privacy, /completed game/i);
  assert.match(privacy, /advertising pixels/i);
  for (const html of [privacy, terms]) {
    const text = html.replace(/\s+/g, " ");
    assert.match(text, /delete (your )?account records within 30 days of your request/i);
    assert.match(text, /four hours after/i);
    assert.doesNotMatch(text, /hours of inactivity/i);
  }
  assert.match(privacy, /latest 100 games/);
  assert.ok(privacy.includes('href="/terms"'));

  // Terms cover Tennessee governing law, fair play, IP, as-is, and liability.
  assert.match(terms, /State of Tennessee, USA/);
  assert.match(terms, /fair play/i);
  assert.match(terms, /intellectual property/i);
  assert.match(terms, /as is/i);
  assert.match(terms, /limitation of liability/i);
  assert.ok(terms.includes('href="/privacy"'));
});

test("main and playground footers clearly link to /privacy and /terms", () => {
  for (const file of ["public/index.html", "public/playground.html"]) {
    const html = read(file);
    const footer = html.match(/<footer>[\s\S]*?<\/footer>/)?.[0] ?? "";
    assert.ok(footer.includes('href="/privacy"'), `${file} footer privacy link`);
    assert.ok(footer.includes('href="/terms"'), `${file} footer terms link`);
  }
});

test("MIT LICENSE exists at repo root for Misty Step", () => {
  const license = read("LICENSE");
  assert.match(license, /^MIT License/m);
  assert.match(license, /Copyright \(c\) 2026 Misty Step/);
  assert.match(license, /Permission is hereby granted, free of charge/);
});

test("/api/health publishes semantic release version alongside commit release", async () => {
  const res = await routeRequest(new Request("https://tripwire.test/api/health"), {
    RELEASE: "abc1234",
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.service, "tripwire");
  assert.equal(body.status, "ok");
  assert.equal(body.environment, "production");
  assert.equal(body.release, "abc1234");
  assert.equal(body.version, `v${pkg.version}`);
  assert.equal(body.releaseVersion, `v${pkg.version}`);

  const overridden = await routeRequest(
    new Request("https://tripwire.test/api/health"),
    { RELEASE: "abc1234", RELEASE_VERSION: "v9.9.9" },
  );
  const overrideBody = await overridden.json();
  assert.equal(overrideBody.version, "v9.9.9");
  assert.equal(overrideBody.releaseVersion, "v9.9.9");
});
