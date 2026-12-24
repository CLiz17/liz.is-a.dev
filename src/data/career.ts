export interface Role {
  lane: string; // short name on the waveform
  title: string;
  place: string;
  from: string; // YYYY-MM
  to: string | null; // null means it's your current role
  note: string;
}

// Newest first
export const roles: Role[] = [
  { lane: 'Accenture', title: 'Associate Software Engineer (Cloud Infrastructure and DevOps)', place: 'Accenture, Bengaluru', from: '2024-08', to: null, note: 'Azure infrastructure, Terraform and CI/CD.' },
  { lane: 'IIT Palakkad', title: 'Capstone Project Intern', place: 'IPTIF, IIT Palakkad', from: '2023-06', to: '2024-05', note: 'Built a deepfake image detection model.' },
  { lane: 'IIT Palakkad', title: 'Junior Internship', place: 'IPTIF, IIT Palakkad', from: '2023-06', to: '2023-11', note: 'Built an image processing block on a ZedBoard FPGA.' },
  { lane: 'IIT Guwahati', title: 'Sophomore Internship', place: 'MARS Lab, IIT Guwahati', from: '2022-12', to: '2023-03', note: 'Built RSA encryption hardware in Verilog.' },
  { lane: 'GTech MuLearn', title: 'Interest Group Lead', place: 'GTech MuLearn', from: '2021-10', to: '2022-05', note: 'Developed the first framework for student interest groups across multiple colleges.' },
  { lane: 'Cyberdome', title: 'Software Engineer', place: 'Kerala Police Cyberdome', from: '2020-06', to: '2024-05', note: 'Developed backend services for Grapnel, the dark-web surveillance platform.' },
];

export const awards = [
  { at: '2022-12', title: '1st Runner Up', event: 'Tink-Her-Hack ’22' },
  { at: '2021-09', title: 'Winner', event: 'HAC’KP ’21' },
  { at: '2020-12', title: 'Winner', event: 'Consilio UI/UX' },
  { at: '2020-09', title: 'Finalist', event: 'NextHack ’20' },
  { at: '2020-08', title: 'Best Performing Award', event: 'HAC’KP ’20' },
];

export const talkMonths = ['2021-06', '2021-09', '2022-02', '2022-03', '2022-06', '2023-01', '2024-05'];

export const skills = [
  ['Cloud and DevOps', 'Azure, Terraform, Azure DevOps, GitHub Actions, Jenkins, JFrog Artifactory, Docker'],
  ['Languages and tools', 'Python, Bash, C/C++, JavaScript, Git, Linux, Flask, REST APIs, Node.js, React'],
  ['AI and computer vision', 'Agentic AI, Azure OpenAI, TensorFlow, OpenCV, YOLO, OCR, pose estimation'],
  ['Hardware', 'Arduino, Verilog, OpenBCI, embedded C'],
];

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const monthName = (date: string) => `${months[Number(date.slice(5)) - 1]} ${date.slice(0, 4)}`;
