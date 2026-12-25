#!/usr/bin/env node
// Refreshes the project list on the portfolio from the GitHub API.
//
//   node scripts/update-projects.mjs            fetch repos, write data/projects.json, update index.html
//   node scripts/update-projects.mjs --offline  rebuild index.html from data/projects.json, no network
//
// Curated text for featured projects lives in data/featured.json and always wins over the API.
// Set GITHUB_TOKEN to raise the API rate limit (the GitHub Action does this for you).
// No dependencies: needs Node.js 20 or newer.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FEATURED_FILE = path.join(ROOT, "data", "featured.json");
const PROJECTS_FILE = path.join(ROOT, "data", "projects.json");
const INDEX_FILE = path.join(ROOT, "index.html");
const MAX_OTHERS = 12;

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Only http(s) links are ever written into the page.
export function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

export function slug(value) {
  return String(value || "other").toLowerCase().replace(/\+\+/g, "pp").replace(/#/g, "sharp").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Combine curated entries with live repository data from the API. */
export function mergeRepos(config, repos) {
  const user = config.user;
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const featuredNames = new Set(config.featured.map((f) => f.name.toLowerCase()));
  const excluded = new Set((config.exclude || []).map((n) => n.toLowerCase()));

  const featured = config.featured.map((f) => {
    const repo = byName.get(f.name.toLowerCase());
    return {
      name: f.name,
      title: f.title || f.name,
      group: f.group || "",
      description: f.description || repo?.description || "",
      language: f.language || repo?.language || "",
      tags: f.tags || repo?.topics || [],
      url: repo?.html_url || `https://github.com/${user}/${f.name}`,
      live: f.live || repo?.homepage || "",
      liveLabel: f.liveLabel || "Live demo",
      stars: repo?.stargazers_count ?? 0,
      pushedAt: repo?.pushed_at || null,
    };
  });

  const others = repos
    .filter((r) => !r.private && !r.fork && !r.archived)
    .filter((r) => !featuredNames.has(r.name.toLowerCase()) && !excluded.has(r.name.toLowerCase()))
    .sort((a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at)))
    .slice(0, MAX_OTHERS)
    .map((r) => ({
      name: r.name,
      description: r.description || "",
      language: r.language || "",
      url: r.html_url,
      live: r.homepage || "",
      stars: r.stargazers_count ?? 0,
      pushedAt: r.pushed_at || null,
    }));

  return { user, groups: config.groups || [], featured, others };
}

function languageBadge(language) {
  if (!language) return "";
  return `<span class="lang lang-${escapeHtml(slug(language))}"><span class="lang-dot" aria-hidden="true"></span>${escapeHtml(language)}</span>`;
}

function stars(count) {
  if (!count) return "";
  return `<span class="stars" title="GitHub stars"><span aria-hidden="true">★</span> ${Number(count)}</span>`;
}

function renderCards(projects) {
  const cards = projects.map((p) => {
    const live = safeUrl(p.live);
    const tags = (p.tags || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("");
    return `      <article class="card" data-lang="${escapeHtml(slug(p.language))}">
        <header class="card-head">
          <h4><a href="${escapeHtml(safeUrl(p.url))}">${escapeHtml(p.title)}</a></h4>${stars(p.stars)}
        </header>
        <p>${escapeHtml(p.description)}</p>
        <ul class="tags" aria-label="Topics">${tags}</ul>
        <footer class="card-foot">
          ${languageBadge(p.language)}
          <span class="links">
            <a href="${escapeHtml(safeUrl(p.url))}" aria-label="${escapeHtml(p.title)} source code on GitHub">Code</a>${
              live
                ? `\n            <a class="primary" href="${escapeHtml(live)}" aria-label="${escapeHtml(p.title)}: ${escapeHtml(p.liveLabel)}">${escapeHtml(p.liveLabel)}</a>`
                : ""
            }
          </span>
        </footer>
      </article>`;
  });
  return cards.join("\n");
}

/** Cards under a heading for each group. A project whose group isn't listed would vanish, so that is an error. */
export function renderFeatured(projects, groups = []) {
  const known = new Set(groups.map((g) => g.id));
  const lost = projects.filter((p) => !known.has(p.group));
  if (lost.length) throw new Error(`No such group for ${lost.map((p) => `${p.name} ("${p.group}")`).join(", ")}`);
  return groups
    .map((group) => ({ ...group, projects: projects.filter((p) => p.group === group.id) }))
    .filter((group) => group.projects.length)
    .map(
      (group) => `      <section class="group" aria-labelledby="group-${escapeHtml(group.id)}">
      <h3 class="group-title" id="group-${escapeHtml(group.id)}">${escapeHtml(group.title)}</h3>
      <div class="grid">
${renderCards(group.projects)}
      </div>
      </section>`,
    )
    .join("\n");
}

export function renderOthers(projects) {
  if (!projects.length) {
    return `      <li class="empty">More repositories will show here after the next refresh.</li>`;
  }
  return projects
    .map((p) => {
      const desc = p.description ? `<span class="desc">${escapeHtml(p.description)}</span>` : "";
      return `      <li data-lang="${escapeHtml(slug(p.language))}"><a href="${escapeHtml(safeUrl(p.url))}">${escapeHtml(p.name)}</a>${desc}${languageBadge(p.language)}</li>`;
    })
    .join("\n");
}

/** Replace the text between <!-- name:start --> and <!-- name:end --> markers. */
export function replaceBetween(html, name, content) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const i = html.indexOf(start);
  const j = html.indexOf(end);
  if (i === -1 || j === -1 || j < i) throw new Error(`index.html is missing the ${name} markers`);
  return `${html.slice(0, i + start.length)}\n${content}\n      ${html.slice(j)}`;
}

export function renderPage(html, data) {
  let out = replaceBetween(html, "featured", renderFeatured(data.featured, data.groups));
  out = replaceBetween(out, "others", renderOthers(data.others));
  return out;
}

async function fetchRepos(user, token) {
  const repos = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(user)}/repos?type=owner&per_page=100&page=${page}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "portfolio-refresh",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (!res.ok) throw new Error(`GitHub API answered ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

async function main() {
  const offline = process.argv.includes("--offline");
  const config = JSON.parse(await readFile(FEATURED_FILE, "utf8"));
  let data;
  if (offline) {
    data = JSON.parse(await readFile(PROJECTS_FILE, "utf8"));
  } else {
    const repos = await fetchRepos(config.user, process.env.GITHUB_TOKEN);
    data = mergeRepos(config, repos);
    await writeFile(PROJECTS_FILE, `${JSON.stringify(data, null, 2)}\n`);
  }
  const html = await readFile(INDEX_FILE, "utf8");
  await writeFile(INDEX_FILE, renderPage(html, data));
  console.log(`Featured: ${data.featured.length}, more repositories: ${data.others.length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
