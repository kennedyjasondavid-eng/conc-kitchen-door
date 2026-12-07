// tests/dom_ids_exist_gate.mjs — every element the app looks up by a fixed id exists (2026-12-07).
// goToNeedsReview looked up #upload-dialog, an id the page never had (the import dialog is #import-modal), so calling it
// threw. Its only caller, a button, was removed on 2026-04-27 and the function stayed. It is gone now, and this check
// fails on any fixed getElementById('x') whose id is neither written in the page nor built from a prefix the page uses
// (an id assembled at run time, like 'mc-kalt-' + k). Authored to fail on main 4b64cd6.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(process.env.DOM_IDS_HTML || new URL('../index.html', import.meta.url), 'utf8');
test('DI-1 every fixed id the app looks up is in the page or built from a prefix it uses', () => {
  const used = [...new Set([...html.matchAll(/getElementById\(\s*'([A-Za-z0-9_-]+)'\s*\)/g)].map((m) => m[1]))];
  const written = (id) => new RegExp('id\\s*=\\s*["\\\\\']*' + id + '(?![A-Za-z0-9_-])').test(html) || html.includes("id = '" + id + "'");
  const built = (id) => {
    const cut = id.lastIndexOf('-');
    if (cut < 1) return false;
    const pre = id.slice(0, cut + 1);
    return html.includes("'" + pre + "' +") || html.includes("'" + pre + "'+") || html.includes('id="' + pre + "' +") || html.includes('id="' + pre + '${') || html.includes("= '" + pre + "';");
  };
  const missing = used.filter((id) => !written(id) && !built(id));
  assert.deepEqual(missing, [], 'looked up but never in the page: ' + missing.join(', '));
  assert.ok(used.length > 200, 'the scan read the page');
});
test('DI-2 goToNeedsReview is gone', () => {
  assert.ok(!/function goToNeedsReview\(/.test(html));
  assert.ok(!html.includes('upload-dialog'));
});
