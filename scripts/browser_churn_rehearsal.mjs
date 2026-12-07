// scripts/browser_churn_rehearsal.mjs — 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7, "Left for its own
// slice"). Run by hand, with a browser: it is too slow for every PR.
//
// The browser gates CI runs used to read the live published files, so the next app PR after a staff menu or resident
// change went red. This rehearses that day on a temporary copy of the repository (never the repository itself):
//   - the ordinary menu change of tests/menu_churn_gate.mjs (churnMenu and restampFlow: every meal one day later, one
//     meal replaced, a swap and a special meal ahead, the flow receipt worked out again);
//   - the ordinary resident day of tests/resident_churn_gate.mjs (two discharges, a breakfast note, the summary rebuilt);
// then runs every browser gate the CI workflow lists (read from .github/workflows/door-tests.yml) in the copy.
//
//   node scripts/browser_churn_rehearsal.mjs                 rehearse this checkout; exit 1 if any gate is red
//   node scripts/browser_churn_rehearsal.mjs --tests-from REF   the same, with tests/ taken from REF (e.g. origin/main):
//                                                            shows which gates the day turns red on that version
//   node scripts/browser_churn_rehearsal.mjs --no-churn      the copy as it is (a control run)
//   add --jobs N to run N gates at once (they share no port or file outside the copy)
// The gate list is always this checkout's workflow, also with --tests-from (a gate that revision lacks is SKIP).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { copyRepo, churnMenu, restampFlow } from '../tests/helpers/menu_churn.mjs';
import { churn } from '../tests/helpers/resident_churn.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const testsFrom = args.includes('--tests-from') ? args[args.indexOf('--tests-from') + 1] : null;
const noChurn = args.includes('--no-churn');
const jobs = args.includes('--jobs') ? Math.max(1, Number(args[args.indexOf('--jobs') + 1]) || 1) : 1;

const workflow = fs.readFileSync(path.join(repo, '.github/workflows/door-tests.yml'), 'utf8');
const gates = [...new Set(workflow.match(/tests\/browser\/[A-Za-z0-9_]+\.mjs/g) || [])];
if (gates.length < 50) throw new Error('found only ' + gates.length + ' browser gates in the workflow');

const dir = copyRepo();
// The copy has no node_modules and no .git: link the checkout's playwright (CI installs it there), and give the copy
// its own repository that borrows the checkout's objects (alternates), so the two gates that read an older build
// (git show) find it, and nothing a gate does with git can reach the checkout's repository.
if (fs.existsSync(path.join(repo, 'node_modules'))) fs.symlinkSync(path.join(repo, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
execFileSync('git', ['init', '-q', dir]);
fs.writeFileSync(path.join(dir, '.git', 'objects', 'info', 'alternates'), path.join(repo, '.git', 'objects') + '\n');
const env = { ...process.env };
try {
  if (testsFrom) {
    // Put back that revision's tests/ whole (gates, helpers and fixtures), so its gates read what they read there.
    fs.rmSync(path.join(dir, 'tests'), { recursive: true, force: true });
    const tar = execFileSync('git', ['archive', '--format=tar', testsFrom, 'tests'], { cwd: repo, maxBuffer: 256 * 1024 * 1024 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  }
  let did = 'no change (control run)';
  if (!noChurn) {
    const m = churnMenu(dir);
    const stamped = await restampFlow(dir);
    const r = churn(dir);
    did = 'menu: ' + m.moved + ' meals moved a day later, ' + m.replaced + ' replaced, swap ' + m.swapKey + ', special ' + m.specialKey
      + (stamped ? ', flow restamped' : '') + '; residents: two discharged, a breakfast note, ' + r.meals + ' meals one Regular less';
  }
  console.log('Rehearsal copy: ' + dir + (testsFrom ? ' (tests/ from ' + testsFrom + ')' : ''));
  console.log('Day: ' + did);
  const red = [], lines = new Map();
  const runOne = (g) => new Promise((resolve) => {
    if (!fs.existsSync(path.join(dir, g))) { lines.set(g, 'SKIP  ' + g + ' (not in this revision)'); return resolve(); }
    const t0 = Date.now();
    const child = spawn(process.execPath, [g], { cwd: dir, env });
    let out = '';
    child.stdout.on('data', (b) => { out += b; }); child.stderr.on('data', (b) => { out += b; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 300000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const ok = code === 0;
      const fails = out.split('\n').filter((l) => /^FAIL |^not ok |Error|AssertionError/.test(l)).slice(0, 4);
      lines.set(g, (ok ? 'green ' : 'RED   ') + g + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)' + (ok ? '' : '\n        ' + fails.map((l) => l.slice(0, 240)).join('\n        ')));
      if (!ok) red.push(g);
      resolve();
    });
  });
  const queue = gates.slice();
  await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await runOne(queue.shift()); }));
  for (const g of gates) console.log(lines.get(g));
  console.log('\n' + (gates.length - red.length) + ' of ' + gates.length + ' browser gates green' + (red.length ? '; red: ' + red.join(' ') : ''));
  process.exitCode = red.length ? 1 : 0;
} finally {
  if (!process.env.KEEP_REHEARSAL) fs.rmSync(dir, { recursive: true, force: true });
}
