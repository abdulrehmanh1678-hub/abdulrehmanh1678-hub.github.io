# abdulrehmanh1678-hub.github.io

[![CI](https://github.com/abdulrehmanh1678-hub/abdulrehmanh1678-hub.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulrehmanh1678-hub/abdulrehmanh1678-hub.github.io/actions/workflows/ci.yml)
[![Refresh projects](https://github.com/abdulrehmanh1678-hub/abdulrehmanh1678-hub.github.io/actions/workflows/refresh-projects.yml/badge.svg)](https://github.com/abdulrehmanh1678-hub/abdulrehmanh1678-hub.github.io/actions/workflows/refresh-projects.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

My developer portfolio, served by GitHub Pages at **https://abdulrehmanh1678-hub.github.io**.

It is a plain static site: one HTML page, one stylesheet and a few lines of JavaScript. There is no framework,
no build step and nothing to install. The project list keeps itself up to date from the GitHub API.

## Features

- **Fast and light.** No frameworks, no web fonts, no trackers. The project cards are plain HTML, so the page
  works and is indexed by search engines even with JavaScript turned off.
- **Light and dark mode.** Follows the visitor's system setting, with a toggle that remembers their choice.
- **Responsive and accessible.** Works from phones to wide screens, with a skip link, visible focus,
  keyboard-friendly filters and reduced-motion support.
- **Self-updating project list.** A GitHub Action refreshes stars, languages and the "More on GitHub" list
  every week.
- **Filter by language.** Show only Python, JavaScript, TypeScript, Go or Java projects.
- **Locked down.** A Content Security Policy allows scripts and styles only from this site.

## Project structure

```
index.html                       the page (project cards are generated between marker comments)
css/style.css                    styles, both themes
js/theme.js                      picks the theme before the page paints
js/main.js                       theme toggle, filters, footer year
data/featured.json               the projects I choose to feature, with my own descriptions
data/projects.json               generated: featured projects plus live data, and other public repos
scripts/update-projects.mjs      fetches repos from the GitHub API and rewrites the project list
test/                            unit tests for the refresh script
.github/workflows/ci.yml         runs the tests and checks the page is in sync
.github/workflows/refresh-projects.yml   weekly refresh, also runnable by hand
```

## Run it locally

Any static file server works:

```bash
python3 -m http.server 8000      # then open http://localhost:8000
```

## Change the projects

1. Edit `data/featured.json`. Each entry takes a repository `name`, a `title`, the `group` it stands in, a one-line
   `description`, a `language`, a few `tags`, and optionally a `live` link and its `liveLabel`. Order in the file is
   order on the page. The groups and their headings are listed at the top of the file.
   Add a repository name to `exclude` to keep it off the "More on GitHub" list.
2. Push. The **Refresh projects** workflow runs, pulls the latest data from the GitHub API and commits the
   updated `index.html` and `data/projects.json`.

You can also run the refresh yourself (Node.js 20 or newer, no packages needed):

```bash
GITHUB_TOKEN=your_token node scripts/update-projects.mjs   # token is optional, it raises the rate limit
node scripts/update-projects.mjs --offline                 # re-render from data/projects.json, no network
npm test
```

To refresh on demand from GitHub, open **Actions → Refresh projects → Run workflow**.

## Add your contact links

Open `index.html` and find the block marked `EDIT ME: CONTACT LINKS` in the Contact section. Uncomment the
lines you want (email, LinkedIn, Upwork, Fiverr) and replace the placeholders with your own links.

## Publish with GitHub Pages

This repository is named `<username>.github.io`, so GitHub serves it at the root of the user site.
Once the repository is public, open **Settings → Pages**, choose **Deploy from a branch**, and pick
`main` and `/ (root)`. Project sites such as `/vaultcheck/` keep working alongside it.

## License

[MIT](LICENSE)
