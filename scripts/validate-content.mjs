// Content checks beyond the schema (the schema itself is enforced by `astro build`/`astro check`):
// publication safety, placeholders, private links, unused figures and house style.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const PRIVATE_REPOS = ['Airfoil-Research', 'CRM-Mahdiran', 'F1-Tenth', 'Mahdiran-Website', 'Odaroo', 'PEXI', 'PICRNN', 'Resume', 'Simorgh-Website', 'Simurgh-Software', 'Technical-Offer-Project'];
const RULES = [
  [/github\.com\/iamrezabarzegar\/(Airfoil-Research|CRM-Mahdiran|F1-Tenth|Mahdiran-Website|Odaroo|PEXI|PICRNN|Resume|Simorgh-Website|Simurgh-Software|Technical-Offer-Project)\b/, 'link to a private repository'],
  [/\+98\s?9\d{2}|09\d{2}\s?\d{3}\s?\d{4}/, 'phone number'],
  [/\[x{2,}|\[x\.x|\bTODO\b|\bTBD\b|lorem ipsum|\[Reference/i, 'placeholder text'],
  [/Talai|Science and Technology Park|Tamin Nahadeh|Aminian|Simin Gaman/i, 'client name that must not be published'],
  [/—/, 'em dash (house style uses commas, colons or parentheses)'],
  [/\b(world-class|cutting-edge|state-of-the-art|revolutionary|visionary|seamless|leverage)\b/i, 'promotional wording'],
];

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const problems = [];
const textFiles = walk('src').filter((f) => /\.(astro|ts|tsx|yaml|css|mjs)$/.test(f));
for (const f of textFiles) {
  const lines = readFileSync(f, 'utf8').split('\n');
  // House style applies to page copy; ported numerical code keeps its original comments.
  const rules = f.startsWith(join('src', 'lib')) || f.startsWith(join('src', 'workers')) ? RULES.slice(0, 4) : RULES;
  lines.forEach((line, i) => {
    for (const [re, what] of rules) if (re.test(line)) problems.push(`${f}:${i + 1}: ${what}`);
  });
}

const content = walk('src/content/projects').filter((f) => f.endsWith('.yaml'));
const allText = textFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
for (const img of walk('src/assets/projects')) {
  const name = relative('src/assets/projects', img).split(sep).join('/');
  if (!allText.includes(name)) problems.push(`${img}: figure is not used by any page`);
}
for (const f of content) {
  const t = readFileSync(f, 'utf8');
  if (/^ {2}src: /m.test(t) && !/^ {2}alt: .{20,}/m.test(t)) problems.push(`${f}: a figure has a missing or very short alt text`);
}

console.log(`checked ${textFiles.length} source files and ${content.length} project files; private repositories guarded: ${PRIVATE_REPOS.length}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('content checks passed');
