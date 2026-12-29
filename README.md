# Portfolio Website

My personal portfolio and blog. It's a static site built with Astro, Tailwind CSS and MDX, with light and dark themes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/preview-dark.png">
  <img alt="The home page: Wai Yan Aung, a tagline, and links to Blogs and About" src=".github/images/preview.png">
</picture>

## Tech stack

- **Framework**: [Astro 7](https://astro.build/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Content**: [MDX](https://mdxjs.com/)
- **Linting and formatting**: [Biome](https://biomejs.dev/)
- **Tests**: [Vitest](https://vitest.dev/)
- **Hosting**: [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/)

## Getting started

You need [Node.js](https://nodejs.org/en/download/) 22.23.4 or later. With nvm, `nvm install` picks the version in `.nvmrc`.

```shell
git clone git@github.com:wyaaung/portfolio-website.git
cd portfolio-website
npm install
npm run dev
```

Then open [http://localhost:4321](http://localhost:4321).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves the built site |
| `npm test` | Runs the tests |
| `npm run check` | Checks linting and formatting |
| `npm run lint:fix` | Fixes what it can |
| `npm run typecheck` | Checks types |

Staged files are linted and formatted on each commit. Pull requests run the lint, type check, tests and build. Merging into `main` runs them again and, if they pass, deploys the site to the `portfolio` Worker on Cloudflare, set up in `wrangler.jsonc`.

## Making changes

| To change | Edit |
| --- | --- |
| The words on Home and About, and contact links | `src/data/profile.ts` |
| The site's address and fonts | `src/config/site.ts` |
| Colours | `src/lib/palette.ts` |
| Text sizes and base styles | `src/styles/global.css` |
| Tags | `src/config/tags.ts` |
| The glossary | `src/data/glossary.ts` |

### Adding a blog

Add an `.mdx` or `.md` file to `src/content/blogs`. Its name becomes the address, so `my-new-blog.mdx` is served at `/blogs/my-new-blog`.

```mdx
---
title: My new blog
description: What it covers, for search results and shared links.
summary: What it is about, in plain words.
published: 2026-12-29
tags: [kubernetes]
---

The first paragraph.
```

- `title` can be up to 120 characters, `description` 160 and `summary` 200.
- `summary` should be easy to read for someone who isn't an engineer. A test checks its reading level.
- Use curly quotes and apostrophes (`’`) in all three.
- Give one to four tags from `src/config/tags.ts`.
- Add `updated: YYYY-MM-DD` if you revise it later.
- There are no drafts: every file in the folder is published.
- Explain any new short form, such as `API`, in the glossary. A test finds the ones you miss.
