// tests/helpers/learned_answers_src.mjs — the remembered import answers (plan R1 to R3, 2026-12-07) for gates that run
// the Needs Review answer functions in a vm. Since R1 to R3 those functions are async: a tag answer asks which words it
// means (doorAsk with boxes), and the store is sent through the one merge after reading the kitchen copy. The stubs
// answer that question with every word ticked (a gate may set box.__ask to answer otherwise) and read the kitchen copy
// from box.__kitchenLearned (absent when unset).
export function learnedAnswersSrc(html) {
  const cut = (a, b) => { const s = html.indexOf(a); if (s < 0) throw new Error('missing ' + a); const e = html.indexOf(b, s); if (e < 0) throw new Error('missing ' + b); return html.slice(s, e); };
  const fn = (name, prefix = 'function ') => cut(prefix + name + '(', '\n}\n') + '\n}\n';
  return [
    cut('/* DOOR_TESTABLE_CORE_START learned-answers */', '/* DOOR_TESTABLE_CORE_END learned-answers */'),
    cut('let _doorLearnedSendChain', '\n}\n') + '\n}\n', fn('doorSendLearnedNROnce', 'async function '), fn('doorAdoptKitchenLearnedNR'), fn('doorRetireLearnedRooms'),
    fn('doorNrItemNoteHTML'), fn('doorNrItemPieces'), fn('doorAskLearnPieces', 'async function '), cut('let _doorNrAsking', '\nasync function nrQuickAnswer('),
  ].join('\n');
}
export const learnedAnswersStubs = `
var doorAsk = async (o) => (typeof __ask === 'function' ? __ask(o) : (o && Array.isArray(o.checks) ? { answer: true, checked: o.checks.slice() } : true));
var doorReadKitchenFile = async () => (typeof __kitchenLearned !== 'undefined' && __kitchenLearned ? { ok: true, data: JSON.parse(JSON.stringify(__kitchenLearned)) } : { absent: true });
var getOperatorName = () => (typeof __operator === 'string' ? __operator : '');
var doorIcon = () => '';
var escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
`;
