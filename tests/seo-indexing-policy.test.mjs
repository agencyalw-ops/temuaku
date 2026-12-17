// SEO Indexing Recovery PRD v4.1 FR-12: the route policy flags what must block a release (negative fixtures included).
import assert from "node:assert/strict";
import { test } from "node:test";
import { classify, evaluate, inspect } from "../scripts/seo/indexing-policy.mjs";

const base = "https://temuaku.com";
const page = ({ title = "T", robots = "", canonical = "", h1 = 1, canonicalInBody = false } = {}) => {
  const meta = `${robots ? `<meta name="robots" content="${robots}"/>` : ""}${canonical && !canonicalInBody ? `<link rel="canonical" href="${canonical}"/>` : ""}`;
  return `<html><head><title>${title}</title>${meta}</head><body>${"<h1>x</h1>".repeat(h1)}${canonicalInBody ? `<link rel="canonical" href="${canonical}"/>` : ""}<a href="/faq">FAQ</a></body></html>`;
};
const check = (path, body, { status = 200, chain = [], sitemap = [path] } = {}) => {
  const url = new URL(base + path);
  return evaluate(url, { status, chain, finalUrl: url.toString() }, inspect(body), new Set(sitemap));
};

test("routes map to the policy", () => {
  const type = (path) => classify(new URL(base + path)).type;
  assert.equal(type("/"), "home");
  assert.equal(type("/template?halaman=2"), "catalog");
  assert.equal(type("/template?q=modern"), "catalog-variant");
  assert.equal(type("/template/botanical-garden"), "template-detail");
  assert.equal(type("/template/botanical-garden/coba"), "template-preview");
  assert.equal(type("/dashboard?view=cart"), "account");
  assert.equal(type("/privasi"), "legal-placeholder");
  assert.equal(type("/wilayah/jawa-tengah/kabupaten-wonosobo"), "local-page");
  assert.equal(type("/budi-ani-x7k2"), "invitation");
});

test("a healthy eligible page passes", () => {
  const result = check("/template/botanical-garden", page({ canonical: `${base}/template/botanical-garden` }));
  assert.deepEqual(result.problems, []);
});

test("negative fixtures fail the gate with P0", () => {
  const cases = [
    ["/faq", page({ robots: "noindex", canonical: `${base}/faq` }), {}, "eligible page is noindex"],
    ["/faq", page({ canonical: `${base}/` }), {}, "canonical"],
    ["/faq", page({ canonical: `${base}/faq`, canonicalInBody: true }), {}, "canonical outside <head>"],
    ["/template?q=x", page({ canonical: `${base}/template` }), { sitemap: [] }, "excluded route is indexable"],
    ["/template/hapus", page({ robots: "noindex" }), { status: 404 }, "in sitemap but not an indexable 200"],
    ["/dashboard", page({}), { sitemap: [] }, "excluded route is indexable"],
  ];
  for (const [path, body, options, expected] of cases) {
    const result = check(path, body, options);
    assert.equal(result.priority, "P0", `${path}: ${result.problems.join("; ")}`);
    assert.ok(result.problems.some((problem) => problem.includes(expected)), `${path} should report "${expected}"`);
  }
});

test("intentional exclusions and missing local pages pass", () => {
  assert.deepEqual(check("/template/x/preview", page({ robots: "noindex, nofollow" }), { sitemap: [] }).problems, []);
  assert.deepEqual(check("/privasi", page({ robots: "noindex, follow" }), { sitemap: [] }).problems, []);
  assert.deepEqual(check("/wilayah/jawa-barat/kota-bekasi", page({ robots: "noindex" }), { status: 404, sitemap: [] }).problems, []);
  assert.deepEqual(check("/template/hapus", page({ robots: "noindex" }), { status: 404, sitemap: [] }).problems, []);
});

test("two h1 elements on an eligible page are reported", () => {
  const result = check("/", page({ canonical: `${base}/`, h1: 2 }));
  assert.ok(result.problems.includes("2 h1"));
});
