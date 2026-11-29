// The one status shape's owner (C4, 2026-11-29): doorStatusTable, doorStatusClock and doorStatusWords, for gates that
// run a send path (publishAndSync, sidePublish, the write guards, the Save footer) in a narrow vm sandbox.
export function statusWordsSource(html) {
  return ['doorStatusTable', 'doorStatusClock', 'doorStatusWords'].map((name) => {
    const s = html.indexOf('function ' + name + '(');
    if (s < 0) return '';
    const e = html.indexOf('\n}\n', s);
    return html.slice(s, e) + '\n}\n';
  }).join('');
}
