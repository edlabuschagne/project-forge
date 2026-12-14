// review-level.mjs — prints the Forge review level, FULL or LIGHT, then one reason per line
// (PROJECT_FORGE.md, "Review levels"). Copy to <project>/scripts/ at Milestone 0 and tune the
// lists below to the project. Compares everything not yet on main (commits, uncommitted and
// untracked files) with `git merge-base HEAD origin/main`. FULL if any changed path is off the
// LIGHT list (both names of a rename), any added line holds a risky word, or anything about git
// is unexpected: it fails closed. This file is never on the LIGHT list, so a change to the lists
// is always FULL. No fetch, no network. Needs Node 18+; for a non-Node project, port it.
// Worked example: Die Weskus Huis, scripts/review-level.mjs (PROJECT_FORGE.md appendix).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// --- tune per project at Milestone 0 ----------------------------------------------------------
const LIGHT = [ // [path prefix, allowed file endings]: low-risk paths, e.g. styles, images, copy
  ['docs/', ['.md']],
];
const LIGHT_FILES = ['HANDOFF.md'];
const ADDED_ONLY = ['verification-shots/']; // new files only: evidence is never changed or deleted
const NEVER_LIGHT = ['docs/acceptance.json', 'docs/verification.md', 'docs/milestones.md']; // lower case
// Broad words deliberately err towards FULL ('auth' also matches 'author'): a false FULL costs a
// review, a false LIGHT can let a risky change through. Tune per project at M0.
const RISKY = ['secret', 'token', 'password', 'api_key', 'auth', 'innerhtml', '<script', 'eval(',
  'exec(', 'child_process', 'subprocess', 'os.system', 'process.env', 'os.environ',
  'insert into', 'delete from', 'drop table', 'alter table', 'deploy', 'production'];
const NOT_SCANNED = ['.md', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.ico', '.pdf', '.woff', '.woff2'];
// ----------------------------------------------------------------------------------------------

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const ends = (p, list) => list.some((e) => p.toLowerCase().endsWith(e));
const isLight = ({ path, added }) => !NEVER_LIGHT.includes(path.toLowerCase()) && (LIGHT_FILES.includes(path)
  || LIGHT.some(([pre, endings]) => path.startsWith(pre) && ends(path, endings))
  || (added && ADDED_ONLY.some((pre) => path.startsWith(pre))));
const risky = (lines) => [...new Set(lines.flatMap((l) => RISKY.filter((w) => l.toLowerCase().includes(w))))];

function classify() {
  if (git('rev-parse', '--is-inside-work-tree').trim() !== 'true') throw new Error('not inside a git work tree');
  process.chdir(git('rev-parse', '--show-toplevel').trim()); // every path below is from the repo root
  const base = git('merge-base', 'HEAD', 'origin/main').trim();
  if (!/^[0-9a-f]{40}$/.test(base)) throw new Error(`unexpected merge-base output: ${JSON.stringify(base)}`);
  const changed = []; // { path, added, scan, untracked? }
  const parts = git('diff', '--name-status', '-z', '-M', '--no-color', '--no-ext-diff', base).split('\0').filter(Boolean);
  for (let i = 0; i < parts.length; ) {
    const status = parts[i++];
    if (/^[RC]\d*$/.test(status)) {
      changed.push({ path: parts[i++], added: false, scan: false }, { path: parts[i++], added: status[0] === 'C', scan: true });
    } else if (/^[AMD]$/.test(status)) changed.push({ path: parts[i++], added: status === 'A', scan: status !== 'D' });
    else throw new Error(`unexpected git status ${JSON.stringify(status)}`);
  }
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean);
  changed.push(...untracked.map((path) => ({ path, added: true, scan: true, untracked: true })));
  if (changed.length === 0) return ['FULL', ['no changes found against origin/main']];
  const reasons = changed.filter((c) => !isLight(c)).map((c) => `path not on the LIGHT list: ${c.path}`);
  for (const c of changed.filter((x) => x.scan && !ends(x.path, NOT_SCANNED))) {
    let added;
    if (c.untracked) {
      const text = readFileSync(c.path, 'utf8');
      added = text.includes('\0') ? [] : text.split('\n');
    } else {
      const diff = git('diff', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', base, '--', `:(literal)${c.path}`).split('\n');
      const start = diff.findIndex((l) => l.startsWith('@@'));
      added = start < 0 ? [] : diff.slice(start).filter((l) => l.startsWith('+')).map((l) => l.slice(1));
    }
    const words = risky(added);
    if (words.length) reasons.push(`risky words added in ${c.path}: ${words.map((w) => `"${w}"`).join(' ')}`);
  }
  return reasons.length ? ['FULL', reasons] : ['LIGHT', [`all ${changed.length} changed paths are on the LIGHT list; no risky words added`]];
}

try {
  const [level, reasons] = classify();
  console.log([level, ...reasons.map((r) => `- ${r}`)].join('\n'));
} catch (e) {
  console.log(`FULL\n- git check failed (fail closed): ${String(e.stderr || e.message).trim().split('\n')[0]}`);
  process.exitCode = 1;
}
