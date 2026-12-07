// scripts/freeze_published.mjs — 2026-12-07: writes the frozen publication the browser gates start from
// (tests/helpers/published.mjs; docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7).
//
//   node scripts/freeze_published.mjs <git ref> <YYYY-MM-DD>
//
// Copies every root .json of <ref> into tests/fixtures/published_<date>/ and writes its README with digests. The
// repository is public, so the resident files are reduced to what a plating scenario needs, and the copy names no
// real room and keeps no note:
//   door_state.json  each room becomes R001, R002, ... (anaphRooms follow); serviceNote, breakfastNote and _history are
//                    dropped and moderateNote emptied; a compliance record keeps its shape (DOOR re-derives a missing
//                    one) but its note and documentation line are replaced; lastImportFile reads "redacted". Tags,
//                    restrictions, allergen flags and the anaphylactic marks are kept: they decide the plates.
//   recent_log.json  [] (it lists rooms and what changed for them).
//   learned_nr.json  {} (keyed by room).
// Every other file is copied byte for byte (menu, overlay, routing, summary, dated meals, flow receipt).
// Then change PUBLISHED_AS_OF in tests/helpers/published.mjs and run the browser gates.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const [ref, date] = process.argv.slice(2);
if (!ref || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('usage: node scripts/freeze_published.mjs <git ref> <YYYY-MM-DD>'); process.exit(2); }
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sha = git('rev-parse', '--short', ref).trim();
const names = git('ls-tree', '--name-only', ref).split('\n').filter((n) => n.endsWith('.json'));
const dir = path.join(repo, 'tests', 'fixtures', 'published_' + date);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const DROP = ['serviceNote', 'breakfastNote', '_history'];
const NOTE = 'documented (note withheld from the test copy)';
const json = (v) => JSON.stringify(v, null, 2) + '\n';
for (const n of names) {
  const raw = git('show', ref + ':' + n);
  let out = raw;
  if (n === 'door_state.json') {
    const s = JSON.parse(raw), map = new Map();
    s.residents.forEach((r, i) => map.set(String(r.room), 'R' + String(i + 1).padStart(3, '0')));
    s.residents = s.residents.map((r) => {
      const c = { ...r, room: map.get(String(r.room)) };
      DROP.forEach((k) => delete c[k]);
      if ('moderateNote' in c) c.moderateNote = '';
      // the compliance record keeps its shape (DOOR re-derives a missing one), never its words
      if (typeof c.complianceResolutionNote === 'string' && c.complianceResolutionNote) c.complianceResolutionNote = NOTE;
      if (c.docs && typeof c.docs === 'object') c.docs = Object.fromEntries(Object.entries(c.docs).map(([k, d]) => [k,
        d && typeof d.line === 'string' ? { ...d, line: d.line.replace(/^(Resolved [^:]*:).*$/s, '$1 ' + NOTE) } : d]));
      return c;
    });
    s.anaphRooms = (s.anaphRooms || []).filter((x) => map.has(String(x))).map((x) => map.get(String(x)));
    if ('lastImportFile' in s) s.lastImportFile = 'redacted';
    out = json(s);
  } else if (n === 'recent_log.json') out = json([]);
  else if (n === 'learned_nr.json') out = json({});
  fs.writeFileSync(path.join(dir, n), out);
}
const menu = JSON.parse(fs.readFileSync(path.join(dir, 'menu_current.json'), 'utf8'))._meta || {};
const rows = names.map((n) => '| `' + n + '` | `' + createHash('sha256').update(fs.readFileSync(path.join(dir, n))).digest('hex') + '` |');
fs.writeFileSync(path.join(dir, 'README.md'), `# The frozen publication the browser scenario gates start from

Written by \`node scripts/freeze_published.mjs ${ref} ${date}\` from \`main\` at \`${sha}\`: DOOR publication
${menu.flow && menu.flow.publication ? menu.flow.publication.sequence + ' (`' + menu.flow.publication.epoch + '`)' : '(no receipt)'},
menu exported \`${menu.exported}\`. Every root \`.json\`, the menu, overlay, routing, summary and dated files byte for byte,
so they stay one publication (\`tests/browser_published_fixture_gate.mjs\` checks it with DOOR's own validator).

The repository is public, so the resident files are reduced (see the script): \`door_state.json\` names rooms R001 to
R${String(names.length && JSON.parse(fs.readFileSync(path.join(dir, 'door_state.json'), 'utf8')).residents.length).padStart(3, '0')} and keeps no note, documentation words or history;
\`recent_log.json\` and \`learned_nr.json\` are empty. Pages never serves \`tests/\` (\`.github/workflows/pages.yml\`).

Read it only through \`tests/helpers/published.mjs\` (\`published(name)\`, \`publishedFiles()\`). Never edit a file here by
hand: the gate checks each against the digest below (a hand edit made together with this table would pass it, so
rewrite the folder only with the script). To move to a newer publication, run the script with a new date, change
\`PUBLISHED_AS_OF\` in the helper, run the browser gates and re-pin any scenario whose starting meal changed.

| File | sha256 |
|---|---|
${rows.join('\n')}
`);
console.log('wrote ' + names.length + ' files to ' + path.relative(repo, dir));
