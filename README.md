# liz.is-a.dev

Chaitanya Liz's portfolio. Built with Astro and Tailwind.

- `npm run dev` starts it locally
- `npm run check`, `npm run build` and `npm run check:links` are what GitHub Actions runs on every push

**Add a project:** add an `.mdx` file to `src/content/projects`. `order` sets its place in the row. With `draft: true` it shows locally but isn't published.

**Add a talk:** put the poster in `src/assets/talks` and add a line to `src/data/talks.ts`.

**Change your roles:** edit `src/data/career.ts`. It feeds both the waveform and the list on the about page.
