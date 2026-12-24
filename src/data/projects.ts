import { getCollection } from 'astro:content';

// The projects on the site, in this order. Drafts come first, and only while developing.
// The other files in content/projects are kept but not shown.
const shown = ['beyond-intellisystem', 'tremor-control-spoon'];

export const getProjects = async () =>
  (await getCollection('projects', ({ id, data }) => (data.draft ? import.meta.env.DEV : shown.includes(id)))).sort(
    (a, b) => shown.indexOf(a.id) - shown.indexOf(b.id) || a.data.order - b.data.order,
  );

/** Where the code lives. Projects without a repository open their own page instead. */
export const repo = (links: { href: string }[]) => links.find((l) => l.href.startsWith('https://github.com/'))?.href;
