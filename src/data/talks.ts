import type { ImageMetadata } from 'astro';

const posters = import.meta.glob<{ default: ImageMetadata }>('../assets/talks/*', { eager: true });
const poster = (id: number) =>
  Object.entries(posters).find(([path]) => path.split('/').pop()!.split('.')[0] === String(id))![1].default;

// Newest first. The number is the poster's file name in src/assets/talks
const list: [number, string, string, string?][] = [
  [24, 'Cybersecurity panel discussion', 'GDSC WoW Summit, Jain University', '12 May 2024'],
  [23, 'Intro to the command line and Git', 'IEEE, VISAT Engineering College', '4 January 2023'],
  [21, 'Trajectory mentor', 'TinkerHub NSSCE'],
  [20, 'How to Git', 'Tech Cafe, IEDC', '14 August'],
  [19, 'Command line and version control', 'Tech Habla, IEEE', '3 June 2022'],
  [18, 'Women in Tech: Talk with Pioneers', 'TinkerHub NSSCE', '7 March 2022'],
  [17, 'Session on Git and GitHub', 'TinkerHub NSSCE', '17 and 18 February 2022'],
  [15, 'Git and GitHub, day 2', 'TinkerHub NSSCE'],
  [16, 'Git and GitHub, day 1', 'TinkerHub NSSCE'],
  [14, 'Introduction to Git and GitHub', 'TinkerHub LBSCEK', '27 September 2021'],
  [13, 'Inspiration Station Radio', 'GTech MuLearn', '7 September'],
  [12, 'Git and GitHub for developers', 'Weborama, IEDC NSSCE', '12 August'],
  [11, 'Overview of the command line', 'Learning Bytes, TinkerHub'],
  [7, 'Command line basics', 'GTech MuLearn', '16 June'],
  [6, 'Introduction to React.js', 'TechHub, NSS College of Engineering', '4 June 2021'],
  [5, 'Intro to Git and GitHub', 'GTech and Flutter', '3 June 2021'],
  [4, 'Basics of JavaScript with a project', 'TechHub'],
  [2, 'Guest speaker', 'Developer Student Clubs'],
  [3, 'DevBytes', 'Developer Student Clubs, Vidya Academy', '23 May'],
];

export const talks = list.map(([id, title, host, date]) => ({ id, title, host, date, image: poster(id) }));
