import { getCollection } from 'astro:content';

export const getProjects = async () =>
  (await getCollection('projects', ({ data }) => import.meta.env.DEV || !data.draft)).sort(
    (a, b) => a.data.order - b.data.order,
  );

const github = 'https://github.com/CLiz17/';

export const more = [
  { title: 'Facial expression recognition', line: 'Reads expressions from a webcam, in the browser.', href: `${github}facial-expression-detection` },
  { title: 'Vending machine logic', line: 'A state machine in Verilog.', href: `${github}vending-machine` },
  { title: 'Number pad door lock', line: 'An 8051 microcontroller that checks a PIN.', href: `${github}doorlock-8051` },
  { title: 'Vidarshana', line: 'Portfolio website for a graphic designer.', href: 'https://cliz17.github.io/vidarshana-portfolio/' },
  { title: 'Doroidoverse', line: 'Portfolio website for an NFT artist.', href: 'https://cliz17.github.io/doroidoverse-nft/' },
  { title: 'E-Fense', line: 'Website for a funded IEEE student project.', href: 'https://ieee-nssce.github.io/e-fense-ieee/' },
  { title: 'Sourorja 2.0', line: 'Event website for the IEEE student branch.', href: 'https://ieee-nssce.github.io/sourorja2.0/' },
  { title: 'IIC NSSCE', line: 'Website for the college innovation council.', href: 'https://cliz17.github.io/iic-nssce/' },
];
