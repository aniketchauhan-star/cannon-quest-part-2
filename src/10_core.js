'use strict';
// =====================================================================
//  CANNON QUEST (2D) — core: helpers, tweens, exact maths engine (x on both sides), rounds
// =====================================================================
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const Ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBackSoft: (t) => { const c1 = 1.1, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }, // a small overshoot (~4 %), then rest
  inBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; },
  outBounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
  outElastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
};
const rr = (a, b) => a + (b - a) * Math.random();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const later = (ms) => new Promise((r) => setTimeout(r, ms)); // boot only (not motion)

// (the game clock, tween() and wait() live in 12_motion.js: GSAP-driven, time-based)
const bez = (a, c, b, e) => { const u = 1 - e; return u * u * a + 2 * u * e * c + e * e * b; };


// =====================================================================
//  Exact fractions + the equation engine, with x on BOTH sides (the user, 4 Dec 2026: six new rounds, from
//  "3x = 2x + 5" to "x/2 + 3 = x/3 + 4"). Each side is a list of terms in the order they read: x-terms (3x, x/2),
//  numbers (5, −4) and a bracket (3(x + 2)). A term keeps its key (id) for as long as it lives, so on the cloud a
//  term glides to its new place, a term that changes pops, and a term that cancels fades (EqUI). Every shot is
//  applied to the WHOLE of both sides: + and − add a term to each side, × and ÷ multiply every term of each side.
// =====================================================================
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }
class Frac {
  constructor(n, d = 1) {
    if (d === 0) throw new Error('division by zero');
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    this.n = n / g || 0; this.d = d / g;
  }
  add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
  abs() { return new Frac(Math.abs(this.n), this.d); }
  isZero() { return this.n === 0; }
  isOne() { return this.n === 1 && this.d === 1; }
}
const F = (n, d = 1) => new Frac(n, d);
const SYM = { '+': '+', '-': '−', '*': '×', '/': '÷' };
// an orb, as ROUNDS writes it: '+5', '-2x', '*6', '/3', '*-2' (its label: "+5", "−2x", "×6", "÷3", "×(−2)"). + and −
// carry a number or an x-term; × and ÷ a number only, which may be negative (neg: "×(−2)", the user's round 5)
function parseOp(s) {
  const k = s[0], x = s.endsWith('x'), neg = (k === '*' || k === '/') && s[1] === '-';
  const body = s.slice(neg ? 2 : 1, x ? -1 : undefined), n = body === '' && x ? 1 : parseInt(body, 10);
  if (!SYM[k] || !(n > 0) || (x && (k === '*' || k === '/'))) throw new Error(`no such orb: ${s} (×0 / ÷0 are never offered)`);
  const sn = neg ? -n : n;
  const layer = k === '+' || k === '-' ? { t: 'add', x, v: F(k === '-' ? -n : n) } : { t: 'mul', v: k === '*' ? F(sn) : F(1, sn) };
  return { k, n, x, neg, sym: SYM[k], label: SYM[k] + (x ? (n === 1 ? '' : n) + 'x' : neg ? `(−${n})` : n), layer };
}
// an equation as ROUNDS writes it ("5x + 3 = 2x + 12", "3(x + 2) = 2x", "x/2 = x - 3", "(x + 4)/3 = x/2"; − or - for
// minus). A bracket over a number ("(x + 4)/3") is a bracket whose number in front is a fraction (1/3).
// Its terms get their keys: L0, L1… on the left, R0, R1… on the right, L0a, L0b… inside a bracket
function parseEq(src) {
  const toks = src.replace(/−/g, '-').match(/\d+|[x()+\-=/]|\S/g) || [];
  let p = 0;
  const peek = () => toks[p], next = () => toks[p++], isNum = (t) => /^\d+$/.test(t || '');
  const fail = (what) => { throw new Error(`ROUNDS "${src}": ${what} expected at "${toks.slice(p).join(' ') || 'the end'}"`); };
  const num = () => (isNum(peek()) ? +next() : fail('a number'));
  const over = () => (peek() === '/' ? (next(), num()) : 1);
  function term(id, sign) {
    const has = isNum(peek()), n = has ? num() : 1;
    if (peek() === 'x') { next(); return { k: 'x', c: F(sign * n, over()), id }; }
    if (peek() === '(') { next(); const items = side(id, ')'); next(); return { k: 'g', m: F(sign * n, over()), items, id }; }
    if (!has) fail('a term');
    return { k: 'n', c: F(sign * n, over()), id };
  }
  function side(pre, end) {
    const out = [];
    let sign = 1;
    if (peek() === '-' || peek() === '+') sign = next() === '-' ? -1 : 1;
    for (;;) {
      out.push(term(pre + (pre.length > 1 ? String.fromCharCode(97 + out.length) : out.length), sign));
      const t = peek();
      if (t === '+' || t === '-') { next(); sign = t === '-' ? -1 : 1; continue; }
      if (t === end) return out;
      fail(end ? `"${end}"` : 'the end');
    }
  }
  const L = side('L', '=');
  next();
  return { L, R: side('R', undefined) };
}
// like terms joined, left to right: the first of each kind keeps its key and takes the sum, the others go, and a sum
// of 0 goes too ("5x + 3 − 2x" → "3x + 3"; "2x + 12 − 2x" → "12"). A bracket is never joined with what is outside it
function combine(side) {
  const out = [];
  for (const t of side) {
    if (t.k === 'g') { out.push(t); continue; }
    const j = out.findIndex((o) => o.k === t.k);
    if (j < 0) { if (!t.c.isZero()) out.push(t); continue; }
    const c = out[j].c.add(t.c);
    if (c.isZero()) out.splice(j, 1); else out[j] = { ...out[j], c };
  }
  return out;
}
// a side × v: every term, and a bracket's number in front (3(x + 2) ÷ 3 = x + 2: a bracket times 1 opens)
function mulSide(side, v) {
  const out = [];
  for (const t of side) {
    if (t.k !== 'g') { out.push({ ...t, c: t.c.mul(v) }); continue; }
    const m = t.m.mul(v);
    if (m.isOne()) out.push(...t.items); else out.push({ ...t, m });
  }
  return combine(out);
}
// a bracket beside other terms is multiplied out ("3(x + 2) − 2x" → "3x + 6 − 2x"); its terms keep their keys
const needsOpen = (side) => side.length > 1 && side.some((t) => t.k === 'g');
const openSide = (side) => side.flatMap((t) => (t.k === 'g' ? t.items.map((u) => ({ ...u, c: u.c.mul(t.m) })) : [t]));
// one shot (orb op) on eq, as the cloud shows it: eq1, the line right after it ("5x + 3 − 2x" joined into "3x + 3");
// and when that leaves a bracket beside other terms, ex, the bracket multiplied out ("3x + 6 − 2x"), then nf, the like
// terms joined ("x + 6"). end: the last of them. s numbers the shot: its new terms' keys (iL7, iR7) are its own
let shotSerial = 0;
function shotSteps(eq, op, s = ++shotSerial) {
  const L = op.layer;
  const side = (S, terms) => (L.t === 'mul' ? mulSide(terms, L.v) : combine([...terms, { k: L.x ? 'x' : 'n', c: L.v, id: `i${S}${s}` }]));
  const eq1 = { L: side('L', eq.L), R: side('R', eq.R) };
  let ex = null, nf = null;
  if (needsOpen(eq1.L) || needsOpen(eq1.R)) {
    ex = { L: needsOpen(eq1.L) ? openSide(eq1.L) : eq1.L, R: needsOpen(eq1.R) ? openSide(eq1.R) : eq1.R };
    nf = { L: combine(ex.L), R: combine(ex.R) };
  }
  return { eq1, ex, nf, end: nf || eq1, s };
}
// x stands alone: one side is just x, the other only a number (or 0). Which side x is on ('L' or 'R'), or null
function xSide(eq) {
  const alone = (side) => side.length === 1 && side[0].k === 'x' && side[0].c.isOne();
  const bare = (side) => side.every((t) => t.k === 'n');
  return alone(eq.L) && bare(eq.R) ? 'L' : alone(eq.R) && bare(eq.L) ? 'R' : null;
}
const isSolved = (eq) => !!xSide(eq);
// "6 = x" read the usual way round: "x = 6" (each term keeps its key, so they glide across the =)
const swapSides = (eq) => ({ L: eq.R, R: eq.L });
// the shortest way to free x from eq with these orbs (ops, each used once) in at most `most` shots: the orbs' labels
// in firing order, or null when there is none. Between ways as short, the orbs earlier in ops go first, so with
// a round's textbook way listed first the game shows that way (findWay)
function findPath(eq, ops, most) {
  const go = (e, depth, used) => {
    if (isSolved(e)) return [];
    if (!depth) return null;
    for (let i = 0; i < ops.length; i++) {
      if (used & (1 << i)) continue;
      const rest = go(shotSteps(e, ops[i], 0).end, depth - 1, used | (1 << i));
      if (rest) return [ops[i].label, ...rest];
    }
    return null;
  };
  for (let d = 0; d <= most; d++) { const p = go(eq, d, 0); if (p) return p; }
  return null;
}
// the way to free x that the game shows (and checks a volley against), with the orbs still in the tray (labels): the
// round's own textbook way (R.way) is tried first, step by step, then any other orb
function findWay(R, eq, labels, most) {
  const ops = labels.map((l) => parseOp(LABEL_SRC(l)));
  const rank = (o) => { const i = R.way.indexOf(LABEL_SRC(o.label)); return i < 0 ? R.way.length : i; };
  return findPath(eq, ops.map((o, i) => [o, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((p) => p[0]), most);
}
const LABEL_SRC = (l) => ({ '+': '+', '−': '-', '×': '*', '÷': '/' }[l[0]] || l[0]) + l.slice(1).replace(/[()]/g, '').replace('−', '-'); // "−2x" → '-2x', "×(−2)" → '*-2'

// ---------- the six rounds (the user's table, 4 Dec 2026, second set): variables on both sides, each solved in TWO
// steps, so every round is one volley on the two-socket cannon (review, 4 Dec 2026: "yha 2 orbs hongi na, ek se toh
// ni ho paega"): the player loads two orbs, 1 then 2, and one FIRE frees x. A miss gets one retry of the volley; a
// second miss and the game shows the way. Any order of two orbs that frees x is accepted (round 2: −2 then −3x too).
//   eq: as it reads; volleys: sockets per volley; way: the textbook way (shown after a second miss); balls: the 8
//   orbs in the tray (each fires once); guide: the tutorial's orbs, in socket order.
// The levels are never named on screen (the user, 25 Nov 2026: no "Level 2" banner) ----------
const ROUNDS = [
  // 1) −3x → 2x = 8, then ÷2 → x = 4
  { eq: '5x = 3x + 8', volleys: [2], way: ['-3x', '/2'], balls: ['+3x', '-3x', '-8', '/5', '+8', '/2', '-5x', '*2'], guide: ['-3x', '/2'] },
  // 2) −3x → 7 = x + 2, then −2 → 5 = x, so x = 5
  { eq: '3x + 7 = 4x + 2', volleys: [2], way: ['-3x', '-2'], balls: ['-4x', '+2', '-3x', '-7', '/3', '-2', '+3x', '+7'] },
  // 3) +2x → 12 = 3x, then ÷3 → 4 = x, so x = 4
  { eq: '12 - 2x = x', volleys: [2], way: ['+2x', '/3'], balls: ['-2x', '/3', '-12', '+2x', '-x', '*3', '+12', '/2'] },
  // 4) a bracket and a negative answer: −2x opens the bracket (3x + 6 − 2x) → x + 6 = 0, then −6 → x = −6
  { eq: '3(x + 2) = 2x', volleys: [2], way: ['-2x', '-6'], balls: ['/3', '-6', '+2x', '-2', '-2x', '+6', '-3x', '*3'] },
  // 5) −x → −x/2 = −3, then ×(−2) → x = 6
  { eq: 'x/2 = x - 3', volleys: [2], way: ['-x', '*-2'], balls: ['*2', '-x', '+3', '*-2', '-3', '+x', '/2', '-2x'] },
  // 6) ×6 (the LCM of 3 and 2) → 2(x + 4) = 3x, then −2x opens the bracket (2x + 8 − 2x) → 8 = x, so x = 8
  { eq: '(x + 4)/3 = x/2', volleys: [2], way: ['*6', '-2x'], balls: ['*3', '-2x', '-4', '*6', '/6', '+2x', '*2', '-3x'] },
];
// ball art from the asset sheet (magenta, pink, green, cyan, coral, blue, yellow, purple) + darker ink for tokens
const BALL_HEX = ['#e33bf8', '#fb2c91', '#4fbf00', '#00b8d4', '#fd5c53', '#3185fd', '#f2b800', '#a54afb'];
const BALL_INK = ['#a312c0', '#d0106d', '#2f8a00', '#0089a6', '#d8352b', '#1d5fd1', '#c27f00', '#7a22d6'];
// an orb's colour says its operation (design review, 23 Nov 2026: "code colour by operation type, + warm, − cool,
// × green, ÷ purple, so players learn by sight"): + orange, − cyan, × green, ÷ violet. With these four the dark label
// keeps 4.9:1 or more against the orb behind it (WCAG AA is 4.5:1; measured on the art: the blue and purple orbs
// stay under 4.5:1 with any ink, so they are not used)
const OP_ART = { '+': 4, '-': 3, '*': 2, '/': 0 };

// =====================================================================
//  Equation → HTML shown on the cloud. data-key lets tokens glide to
//  their new places when the equation changes (FLIP animation).
// =====================================================================
const IMG = 'assets/img/';
const symHTML = (s) => (s === '÷' ? '<span class="dv"></span>' : s);
// an orb's label: "−2x" with its x set as mathematics (.bx), "÷3" with the font's own ÷
const labelHTML = (op) => symHTML(op.sym) + (op.x ? (op.n === 1 ? '' : op.n) + '<span class="bx">x</span>' : op.neg ? `<span class="pn">(</span>−${op.n}<span class="pn">)</span>` : op.n);
const labelCls = (op) => (op.label.length > 4 ? ' class="xl"' : op.label.length > 2 ? ' class="lg"' : ''); // (three signs, "−2x" "−18": a size smaller, to fit the orb; "×(−2)" smaller again)
// x on the cloud is the letter x, in x's own violet (design review, 23 Nov 2026: x's cage stands on the deck now, as
// the cannon's target, and the equation reads as written algebra)
const X_HTML = '<span class="xv">x</span>';
const tk = (cls, key, inner) => `<span class="tk ${cls}" data-key="${key}">${inner}</span>`;
// a number without its sign: 5, or 3/4 as a stacked fraction
const absHTML = (fr) => (fr.d === 1 ? String(Math.abs(fr.n)) : `<span class="frac"><span class="fn">${Math.abs(fr.n)}</span><span class="fb"></span><span class="fd">${fr.d}</span></span>`);
// a term without its sign: "5", "3x", "x"; x/2 and 2x/3 as stacked fractions
function termHTML(t) {
  if (t.k === 'n') return tk('num', t.id, absHTML(t.c));
  const a = Math.abs(t.c.n), top = (a === 1 ? '' : a) + X_HTML;
  if (t.c.d === 1) return tk('xt', t.id, top);
  return tk('xt frac', t.id, `<span class="fn">${top}</span><span class="fb"></span><span class="fd">${t.c.d}</span>`);
}
const isNeg = (t) => (t.k === 'g' ? t.m : t.c).n < 0;
// a term's sign: + or − between terms; a side's first term shows only its − (.sg: a sign, which goes when its term
// moves to the front of its side without its term going)
const signHTML = (t, first) => (first && !isNeg(t) ? '' : tk(first ? 'op sg ng1' : 'op sg', t.id + 'o', isNeg(t) ? '−' : '+'));
function bodyHTML(t) {
  if (t.k !== 'g') return termHTML(t);
  const m = t.m.abs(), inner = t.items.map((u, j) => signHTML(u, !j) + termHTML(u)).join('');
  // a bracket over a number ("(x + 4)/3", m = 1/3): a stacked fraction, its terms on top (in brackets only after a
  // number: "2(x + 4)/3"); its bar and number are keyed too, so as ×6 clears it they fade and "2(" pops in
  if (m.d !== 1) {
    const top = m.n === 1 ? inner : tk('num', t.id + 'm', String(m.n)) + tk('paren', t.id + 'l', '(') + inner + tk('paren', t.id + 'r', ')');
    return `<span class="frac gf"><span class="fn">${top}</span>${tk('fb', t.id + 'b', '')}<span class="fd">${tk('num', t.id + 'd', String(m.d))}</span></span>`;
  }
  return (m.isOne() ? '' : tk('num', t.id + 'm', absHTML(m))) + tk('paren', t.id + 'l', '(') + inner + tk('paren', t.id + 'r', ')');
}
// a side as it reads (a side with no terms left is 0)
const sideHTML = (S, side) => (side.length ? side.map((t, j) => signHTML(t, !j) + bodyHTML(t)).join('') : tk('num', S + 'z', '0'));
const eqHTML = (eq) => sideHTML('L', eq.L) + tk('op eqs', 'eq', '=') + sideHTML('R', eq.R);
// the moment a shot lands: its term joins the end of EACH side ("5x + 3 − 2x = 2x + 12 − 2x"), with the keys
// shotSteps gave it (a term that stays, as in "3(x + 2) − 2x", keeps its place). × and ÷ take a side of more than
// one term in brackets ("(x/2 + 3) × 6"). The new terms wait hidden (.hid) until their orb's copy lands on them
function impactHTML(eq, op, color, s) {
  const L = op.layer;
  const one = (S, side) => {
    const key = `i${S}${s}`;
    let html = sideHTML(S, side);
    if (L.t === 'mul' && side.length > 1) html = tk('paren', `p${S}${s}`, '(') + html + tk('paren', `q${S}${s}`, ')');
    const sign = L.t === 'mul' ? symHTML(op.sym) : L.v.n < 0 ? '−' : '+';
    const mag = L.t === 'mul' ? tk('num', key, op.neg ? `(−${op.n})` : String(op.n)) : termHTML({ k: L.x ? 'x' : 'n', c: L.v, id: key });
    return html + `<span class="inc hid" style="--tok:${color}">${tk('op sg', key + 'o', sign)}${mag}</span>`;
  };
  return one('L', eq.L) + tk('op eqs', 'eq', '=') + one('R', eq.R);
}
