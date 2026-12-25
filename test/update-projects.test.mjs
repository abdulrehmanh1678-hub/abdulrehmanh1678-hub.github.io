import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  escapeHtml, safeUrl, slug, mergeRepos, renderFeatured, renderOthers, replaceBetween, renderPage,
} from "../scripts/update-projects.mjs";

const repo = (name, extra = {}) => ({
  name, private: false, fork: false, archived: false, html_url: `https://github.com/me/${name}`,
  description: `${name} repo`, language: "Python", homepage: "", stargazers_count: 0,
  pushed_at: "2026-01-01T00:00:00Z", ...extra,
});

const config = {
  user: "me",
  groups: [{ id: "tools", title: "Tools & more" }, { id: "games", title: "Games" }],
  featured: [{ name: "alpha", title: "Alpha", group: "tools", description: "Curated text", tags: ["one"], live: "https://me.github.io/alpha/" }],
  exclude: ["me.github.io"],
};

test("escapeHtml escapes markup", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(escapeHtml(null), "");
});

test("safeUrl keeps only http and https links", () => {
  assert.equal(safeUrl("https://example.com/a"), "https://example.com/a");
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("not a url"), "");
});

test("slug makes filter keys", () => {
  assert.equal(slug("JavaScript"), "javascript");
  assert.equal(slug("C++"), "cpp");
  assert.equal(slug("Jupyter Notebook"), "jupyter-notebook");
  assert.equal(slug(""), "other");
});

test("curated text wins and live data fills the rest", () => {
  const data = mergeRepos(config, [repo("alpha", { stargazers_count: 5, language: "Java" })]);
  const [alpha] = data.featured;
  assert.equal(alpha.description, "Curated text");
  assert.equal(alpha.language, "Java");
  assert.equal(alpha.stars, 5);
  assert.equal(alpha.live, "https://me.github.io/alpha/");
});

test("a featured repo missing from the API still renders", () => {
  const data = mergeRepos(config, []);
  assert.equal(data.featured[0].url, "https://github.com/me/alpha");
});

test("other repos skip forks, private, archived, featured and excluded ones, newest first", () => {
  const data = mergeRepos(config, [
    repo("alpha"), repo("forked", { fork: true }), repo("secret", { private: true }), repo("old", { archived: true }),
    repo("me.github.io"), repo("older", { pushed_at: "2025-01-01T00:00:00Z" }), repo("newer", { pushed_at: "2026-06-01T00:00:00Z" }),
  ]);
  assert.deepEqual(data.others.map((r) => r.name), ["newer", "older"]);
});

test("rendered cards escape text and drop unsafe links", () => {
  const html = renderFeatured([{ group: "tools", title: "<b>X</b>", description: "a & b", tags: ["<t>"], url: "https://github.com/me/x", live: "javascript:bad", language: "Python" }], config.groups);
  assert.match(html, /&lt;b&gt;X&lt;\/b&gt;/);
  assert.match(html, /a &amp; b/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /data-lang="python"/);
});

test("cards stand under their group's heading, and a group with no projects gets no heading", () => {
  const html = renderFeatured(mergeRepos(config, []).featured, config.groups);
  assert.match(html, /<h3 class="group-title" id="group-tools">Tools &amp; more<\/h3>\s*<div class="grid">\s*<article/);
  assert.doesNotMatch(html, /Games/);
});

test("a project in a group that doesn't exist stops the build instead of vanishing", () => {
  assert.throws(() => renderFeatured([{ name: "alpha", group: "typo" }], config.groups), /alpha \("typo"\)/);
});

test("an empty list of other repos shows a note", () => {
  assert.match(renderOthers([]), /next refresh/);
});

test("replaceBetween swaps content and keeps markers", () => {
  const out = replaceBetween("a <!-- x:start -->old<!-- x:end --> b", "x", "new");
  assert.match(out, /<!-- x:start -->\nnew\n\s*<!-- x:end -->/);
  assert.throws(() => replaceBetween("no markers", "x", "new"));
});

test("index.html renders the same twice in a row", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const data = JSON.parse(await readFile(new URL("../data/projects.json", import.meta.url), "utf8"));
  const once = renderPage(html, data);
  assert.equal(renderPage(once, data), once);
  assert.equal((once.match(/class="card"/g) || []).length, data.featured.length);
});

test("every featured project sits in a listed group and can be found with a filter", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const { groups, featured } = JSON.parse(await readFile(new URL("../data/featured.json", import.meta.url), "utf8"));
  const filters = [...html.matchAll(/data-filter="([^"]+)"/g)].map((m) => m[1]);
  for (const project of featured) {
    assert.ok(groups.some((g) => g.id === project.group), `${project.name}: group ${project.group}`);
    assert.ok(filters.includes(slug(project.language)), `${project.name}: no filter for ${project.language}`);
  }
});
