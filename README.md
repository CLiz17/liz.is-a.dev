# liz.is-a.dev

Chaitanya Liz's portfolio. Built with Astro and Tailwind.

- `npm run dev` starts it locally
- `npm run check`, `npm run build` and `npm run check:links` are what GitHub Actions runs on every push

**Add a project:** add an `.mdx` file to `src/content/projects`. `order` sets its place in the row. With `draft: true` it shows locally but isn't published.

**Add a talk:** put the poster in `src/assets/talks` and add a line to `src/data/talks.ts`.

**Choose the projects shown:** edit `shown` in `src/data/projects.ts`. A project with a GitHub link opens there; any other opens its own page.

**Bring back the about page:** it is hidden for now. Rename `src/pages/_about.astro` to `about.astro` and add `['/about/', 'about']` to `nav` in `src/layouts/Base.astro`.
