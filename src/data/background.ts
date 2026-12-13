export interface Entry {
  when: string;
  sort: string;
  title: string;
  where: string;
  note?: string;
  kind: 'education' | 'research' | 'work' | 'teaching' | 'honor' | 'robotics' | 'leadership';
  home?: boolean;
}

export const timeline: Entry[] = [
  { when: 'Oct 2026 – present', sort: '2026-10', kind: 'robotics', home: true, title: 'Software developer, autonomous car team (F1TENTH, 1:10 scale)', where: 'FIRA and RoboCup IranOpen · supervisor: Abdolreza Pasharavesh', note: 'Camera-based racing stack in ROS Noetic and Gazebo; simulation results so far, physical laps pending.' },
  { when: 'Aug 2026 – present', sort: '2026-08', kind: 'research', title: 'Blind physics-informed simulator of droplet collision', where: 'Fluid Mechanics Lab, Sharif University of Technology' },
  { when: 'Jun 2026 – present', sort: '2026-06', kind: 'research', home: true, title: 'Undergraduate researcher, Fluid Mechanics Lab', where: 'Sharif University of Technology · advisor: Prof. Mohamad Ali Bijarchi', note: 'Two studies in progress: a blind physics-informed simulator of droplet collision, and stress versus force fitting of eddy viscosity in separated-flow RANS.' },
  { when: 'Jun 2026 – present', sort: '2026-06', kind: 'work', home: true, title: 'Co-founder, PEXI', where: 'Pet-care marketplace and health platform, Tehran', note: 'Built the first version of the platform.' },
  { when: 'Aug 2025', sort: '2025-08', kind: 'leadership', title: 'Executive team manager', where: '4th International Conference on Economics and Business Management, Tehran', note: 'Led a 40-person executive team that organized and ran the two-day conference.' },
  { when: 'May – Jun 2025', sort: '2025-05', kind: 'work', title: 'Co-inventor, two Iranian invention applications', where: 'Music-services matching; wheel and tire services', note: 'Both applications are pending; neither is a granted patent.' },
  { when: '2023 – present', sort: '2023-09', kind: 'work', home: true, title: 'Freelance full-stack developer', where: 'Self-employed, Tehran', note: 'Web platforms and automation for companies: Simurgh360, Odaroo, Mahdiran and smaller tools.' },
  { when: '2023 – 2025', sort: '2023-10', kind: 'teaching', home: true, title: 'Teaching assistant to head TA, Fundamentals of Programming', where: 'Sharif University of Technology · instructor: Mohammad Zarei', note: 'Four terms, from grader to project lead TA to head TA, for classes of about 120 to 130 students.' },
  { when: '2023 – expected 2028', sort: '2023-09', kind: 'education', home: true, title: 'B.Sc. in Mechanical Engineering', where: 'Sharif University of Technology, Tehran' },
  { when: 'Aug 2023', sort: '2023-08', kind: 'honor', title: 'National University Entrance Exam (Konkour)', where: 'Top 1% of competitors' },
  { when: '2022 – 2026', sort: '2022-10', kind: 'teaching', title: 'Astrophysics instructor, olympiad preparation', where: 'Young Scholars Club, Ministry of Education', note: 'About 60 students from six schools preparing for the national olympiad; observatory training at four sessions.' },
  { when: 'Sep 2022', sort: '2022-09', kind: 'honor', home: true, title: 'Bronze medal, Iranian National Astronomy and Astrophysics Olympiad', where: 'Also member of Iran’s National Elites Foundation since Sep 2022' },
  { when: '2020 – 2023', sort: '2020-09', kind: 'education', title: 'Diploma in Mathematics and Physics', where: 'Allameh Tabatabaei High School, Tehran' },
];

export const skills: { group: string; items: string }[] = [
  { group: 'Scientific machine learning', items: 'PyTorch; physics-informed and hard-constrained networks; ConvLSTM, CNNs and U-Net; uncertainty heads; scikit-learn' },
  { group: 'CFD and numerical methods', items: 'Finite-volume RANS (SIMPLEC, Rhie–Chow); OpenFOAM with custom turbulence-model libraries; Basilisk (VOF); finite-element and stream-function–vorticity Newton solvers; Cahn–Hilliard phase-field solvers; spectral Poisson solvers; turbulence models (SA, k–ω SST, k–ℓ, explicit algebraic stress); inverse problems; grid-convergence studies; panel methods' },
  { group: 'Engineering software', items: 'ANSYS Fluent; MATLAB; EES; NIST REFPROP; CoolProp; Bentley WaterGEMS; SolidWorks; Blender (Python scripting)' },
  { group: 'Robotics and vision', items: 'ROS Noetic; Gazebo; OpenCV (calibration, bird’s-eye projection); pure-pursuit control' },
  { group: 'Programming', items: 'Python (NumPy, SciPy, pandas, Matplotlib); TypeScript and JavaScript; Go; SQL' },
  { group: 'Web and backend', items: 'Django and Django REST Framework; FastAPI; Next.js; React; Node.js; Streamlit; Three.js and React Three Fiber; PostgreSQL; Redis; Celery; SQLite' },
  { group: 'Testing and operations', items: 'Git; GitHub Actions; pytest; Playwright; Docker; Nginx; Linux' },
  { group: 'Writing', items: 'LaTeX; technical reports for every public project' },
];
