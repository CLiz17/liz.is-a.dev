import { getCollection } from 'astro:content';

// The projects on the site, in this order. Drafts come first, and only while developing.
// The other files in content/projects are kept but not shown.
const shown = ['beyond-intellisystem', 'tremor-control-spoon'];

export const getProjects = async () =>
  (await getCollection('projects', ({ id, data }) => (data.draft ? import.meta.env.DEV : shown.includes(id)))).sort(
    (a, b) => shown.indexOf(a.id) - shown.indexOf(b.id) || a.data.order - b.data.order,
  );

const github = 'https://github.com/CLiz17/';

export const more = [
  { title: 'Facial expression recognition', line: 'Reads expressions from a webcam, in the browser.', href: `${github}facial-expression-detection` },
  { title: 'Vending machine logic', line: 'A state machine in Verilog.', href: `${github}vending-machine` },
  { title: 'Number pad door lock', line: 'An 8051 microcontroller that checks a PIN.', href: `${github}doorlock-8051` },
  { title: 'E-Fense', line: 'Website for a funded IEEE student project.', href: 'https://ieee-nssce.github.io/e-fense-ieee/' },
  { title: 'Sourorja 2.0', line: 'Event website for the IEEE student branch.', href: 'https://ieee-nssce.github.io/sourorja2.0/' },
  { title: 'IIC NSSCE', line: 'Website for the college innovation council.', href: 'https://cliz17.github.io/iic-nssce/' },
];
