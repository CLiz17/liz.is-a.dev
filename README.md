# liz.is-a.dev

Chaitanya Liz's portfolio. Built with Astro and Tailwind.

- `npm run dev` starts it locally
- `npm run check`, `npm run build` and `npm run check:links` are what GitHub Actions runs on every push
- Every push to `main` is published to GitHub Pages by `.github/workflows/publish.yml`. The site before this one is kept on the `old-site` branch

**Add a project:** add an `.mdx` file to `src/content/projects`. `order` sets its place in the row. With `draft: true` it shows locally but isn't published.

**Add a talk:** put the poster in `src/assets/talks` and add a line to `src/data/talks.ts`.

**Choose the projects shown:** edit `shown` in `src/data/projects.ts`. A project with a GitHub link opens there; any other opens its own page.

**Bring back a hidden page:** projects, talks and about are hidden for now. In `src/pages`, take the underscore off `_projects`, `_talks.astro` or `_about.astro`, then add its entry to `nav` in `src/layouts/Base.astro`, for example `['/projects/', 'projects']`. The menu shows again once it has two entries.
