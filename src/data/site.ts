export const site = {
  name: 'Reza Barzegar',
  url: 'https://iamrezabarzegar.github.io',
  title: 'Reza Barzegar · Computational Engineering and Scientific Machine Learning',
  description:
    'Reza Barzegar, mechanical engineering student and undergraduate researcher at Sharif University of Technology: computational fluid dynamics, physics-informed machine learning, numerical methods and engineering software.',
  role: 'B.Sc. student in Mechanical Engineering and undergraduate researcher, Fluid Mechanics Lab',
  affiliation: 'Sharif University of Technology',
  location: 'Tehran, Iran',
  email: 'reza.barzegar205@sharif.edu',
  links: {
    github: 'https://github.com/iamrezabarzegar',
    linkedin: 'https://www.linkedin.com/in/iamrezabarzegar/',
    orcid: 'https://orcid.org/0009-0002-7472-6077',
    repo: 'https://github.com/iamrezabarzegar/iamrezabarzegar.github.io',
  },
  advisor: { name: 'Prof. Mohamad Ali Bijarchi', url: 'https://scholar.google.com/citations?user=0YjtrYIAAAAJ&hl=en' },
  updated: '2026-12-13',
} as const;

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/research/', label: 'Research' },
  { href: '/engineering/', label: 'Engineering' },
  { href: '/projects/', label: 'Projects' },
  { href: '/lab/', label: 'Lab' },
  { href: '/about/', label: 'About' },
  { href: '/cv/', label: 'CV' },
] as const;
