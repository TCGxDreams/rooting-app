/**
 * Bậc gợi ý do bộ kiểm chứng chọn, và bộ lọc mọi tin nhắn của LLM.
 * LLM chỉ diễn đạt lại một gợi ý đã có sẵn; không có LLM thì dùng thẳng gợi ý này.
 */
import { type Line, type Node, type Poly, type Q, deg, exprPoly, isSolved, pEq, pEval, pMono, pMul, pNeg, pScale, parseLine, q, qEq, qNeg, qStr, sameMeaning, solve, toPoly } from "./algebra";
import { type RuleId, ruleById } from "./rules";

export interface FixContext { problem: string; lastGood: string; wrongLine: string; rule: RuleId | null }
export const MAX_TIER = 3;

const side = (s: string, i: 0 | 1) => s.split("=")[i]?.trim() ?? s;
/** Vế bị đổi giá trị giữa hai dòng, và một số thử làm lộ khác biệt. */
function changed(c: FixContext): { from: string; to: string; t: number } | null {
  try {
    const a = parseLine(c.lastGood), b = parseLine(c.wrongLine);
    const roots = a.kind === "eqs" ? solve(a) ?? [] : [];
    const pick = (x: string, y: string) => {
      const p = exprPoly(x), r = exprPoly(y);
      if (pEq(p, r)) return null;
      for (const t of [1, 2, 3, 4, 5]) if (!roots.some((z) => z.rational && qEq(z.rational, q(t))) && !qEq(pEval(p, q(t)), pEval(r, q(t)))) return { from: x, to: y, t };
      return null;
    };
    if (a.kind === "expr") return pick(c.lastGood, c.wrongLine);
    if (b.kind !== "eqs" || a.kind !== "eqs" || a.eqs.length > 1 || b.eqs.length > 1) return null;
    // Chỉ so được khi đúng một vế thay đổi; nếu cả hai vế đổi thì khác nhau chưa chắc là sai.
    const l = pick(side(c.lastGood, 0), side(c.wrongLine, 0)), r = pick(side(c.lastGood, 1), side(c.wrongLine, 1));
    return l && r ? null : l ?? r;
  } catch { return null; }
}
export const bracket = (s: string) => /\(([^()]*)\)\s*(?:²|\^\s*2)/.exec(s)?.[1].trim() ?? null;

export function template(c: FixContext, tier: number): string {
  const t = Math.min(Math.max(tier, 1), MAX_TIER) - 1;
  const ch = changed(c), b = bracket(c.lastGood);
  const tryNumber = ch
    ? `Em thử x = ${ch.t} vào ${ch.from}, rồi vào ${ch.to}. Hai kết quả có bằng nhau không?`
    : "Em thay kết quả cuối của mình vào đề. Hai vế có bằng nhau không?";
  const fam = c.rule ? ruleById(c.rule).family : null;
  if (fam === "square" && b) return [
    tryNumber,
    `(${b})² nghĩa là lấy (${b}) nhân với chính nó. Trong bảng nhân bên dưới, em điền được những ô nào còn dấu hỏi?`,
    `Em viết (${b})(${b}) ra giấy rồi nhân từng cặp một. Có tất cả bao nhiêu tích, và mỗi tích mang dấu gì?`,
  ][t];
  const by: Partial<Record<RuleId, string[]>> = {
    L1: [tryNumber, "Số đứng trước ngoặc nhân với cả nhóm trong ngoặc. Trong nhóm đó có mấy số hạng?", "Em vẽ mũi tên từ số trước ngoặc đến từng số hạng bên trong. Mũi tên nào em chưa tính?"],
    L2: [tryNumber, "Trước ngoặc là dấu trừ. Nếu coi đó là nhân với một số âm, em nhân với những số hạng nào trong ngoặc?", "Em viết riêng phần ngoặc đứng sau dấu trừ ra. Dấu của từng số hạng thay đổi thế nào?"],
    L3: ["Từ dòng trên xuống dòng này, số hạng nào đã sang vế bên kia?", "Để số hạng đó biến mất ở vế cũ, em phải cộng hay trừ nó ở cả hai vế?", "Em viết thêm một dòng ở giữa, ghi rõ phép tính làm ở cả hai vế. Hai vế lúc này trông thế nào?"],
    L4: ["Số đứng sát chữ x nghĩa là cộng với x hay nhân với x?", "Muốn bỏ một phép nhân thì em dùng phép tính nào?", "Em thử thay kết quả của mình vào dòng trên. Hai vế có bằng nhau không, và phép tính nào sẽ sửa được?"],
    L5: ["Em thay kết quả của mình vào dòng trên. Hai vế có bằng nhau không?", "Để x đứng một mình, em cần chia cả hai vế cho số nào?", "Em viết phép chia đó ở cả hai vế. Số nào nằm ở tử, số nào nằm ở mẫu?"],
    N1: ["Có số nào làm cả hai vế của đề cùng bằng 0 không?", "Khi chia hai vế cho x, em đang ngầm cho rằng x khác số nào?", "Em chuyển hết về một vế rồi đặt nhân tử chung. Một tích bằng 0 khi nào?"],
    N2: ["Có mấy số khi bình phương lên thì bằng vế phải?", "Số âm bình phương lên cho kết quả âm hay dương?", "Em viết riêng từng trường hợp cho phần trong ngoặc. Có mấy trường hợp?"],
  };
  if (c.rule && by[c.rule]) return by[c.rule]![t];
  return [
    "Từ dòng trên xuống dòng này em đã làm phép tính nào? Em thử tính lại riêng phép đó nhé?",
    tryNumber,
    "Em viết thêm một dòng ở giữa, chỉ làm đúng một phép tính. Dòng đó trông thế nào?",
  ][t];
}

// ---------- Bộ lọc tin nhắn ----------
const UNITS: Record<string, number> = { một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
const word = (w: string) => `(?<!\\p{L})(?:${w})(?!\\p{L})`;
const FIRST = "một|hai|ba|bốn|năm|sáu|bảy|bẩy|tám|chín|mười", NEXT = `${FIRST}|mốt|tư|lăm|nhăm|mươi|trăm|linh|lẻ`;
const NUMERAL = new RegExp(`${word(FIRST)}(?:\\s+${word(NEXT)})*`, "gu");
/** "hai mươi tư" → "24". Hai số đứng cạnh nhau như "hai ba" thì giữ thành "2 3". */
function numeral(s: string): string {
  const out: number[] = [];
  let acc = 0, u: number | null = null;
  const flush = () => { if (acc || u !== null) out.push(acc + (u ?? 0)); acc = 0; u = null; };
  for (const w of s.split(/\s+/)) {
    if (w in UNITS) { if (u !== null) flush(); u = UNITS[w]; }
    else if (w === "mười") { if (u !== null) flush(); acc += 10; }
    else if (w === "mươi") { acc += (u ?? 1) * 10; u = null; }
    else if (w === "trăm") { acc += (u ?? 1) * 100; u = null; }
  }
  flush();
  return out.join(" ");
}
const rx = (w: string) => new RegExp(word(w), "gu");
/** Đưa lời văn về cùng một dạng ký hiệu: số bằng chữ, "cộng", "nhân", "bằng"… */
function normalize(text: string): string {
  return text
    .replace(/²/g, "^2").replace(/³/g, "^3").normalize("NFKC").replace(/\p{Cf}/gu, "").toLowerCase()
    .replace(/\$|\\[()[\]]/g, " ").replace(/\\(?:cdot|times)/g, "·")
    .replace(/[−–—‒]/g, "-").replace(/[×⋅∙•*]/g, "·")
    .replace(NUMERAL, numeral)
    .replace(new RegExp(`${word("bằng|là|số")}\\s+không(?!\\p{L})`, "gu"), (m) => m.replace(/không$/, "0"))
    .replace(/(\d+)\s+phần\s+(\d+)/g, "$1/$2").replace(/(\d+)\s+rưỡi/g, (_, n) => `${2 * +n + 1}/2`)
    .replace(rx("cộng|dương"), "+").replace(rx("trừ|âm"), "-").replace(rx("nhân với|nhân|lần"), "·")
    .replace(/ẩn (?:số )?(?=x(?!\p{L}))/gu, "").replace(/tích (?:của )?([\dx²]+) (?:và|với) (?=[\dx])/g, "$1 · ")
    .replace(new RegExp(`${word("bằng")}(?!\\s+nhau)`, "gu"), "=")
    .replace(/(?<=[x)])\s*(?:bình phương|mũ 2)(?!\p{L})/gu, "²").replace(/(?<=[x)])\s*mũ 3(?!\d)/g, "³")
    .replace(/\^\{?2\}?/g, "²").replace(/\^\{?3\}?/g, "³")
    .replace(/(?<=[\dx)])\s*\.\s*(?=[x(])/g, "·")
    .replace(/x(?=\p{L})|(?<=\p{L})x/gu, " ").replace(/\s+/g, " ");
}

type Mono = { key: string; neg: boolean; signed: boolean };
const split = (p: Poly): Poly[] => p.map((c, i) => pMono(c, i)).filter((m) => m.length);
const mono = (p: Poly, signed = true): Mono => { const k = p[deg(p)], neg = k.n < 0n; return { key: `${deg(p)}:${qStr(neg ? qNeg(k) : k)}`, neg, signed }; };
const FACTOR = "(?:\\(\\s*-?\\s*\\d+(?:[.,/]\\d+)?\\s*\\)|\\(\\s*x\\s*\\)|\\d+(?:[.,/]\\d+)?(?![²³\\d])|x[²³]?)";
const CHAIN = new RegExp(`([+-]\\s*)?${FACTOR}(?:\\s*·?\\s*${FACTOR})*`, "g");
/** Mọi đơn thức có trong lời văn, đã nhân gọn: "2 · 3 x" là 6x. */
function monosIn(s: string): Mono[] {
  const out: Mono[] = [];
  for (const m of s.matchAll(CHAIN)) try { const p = exprPoly(m[0]); if (p.length) out.push(mono(p, !!m[1])); } catch { /* không phải đơn thức */ }
  return out;
}

const parts = (e: Node): Poly[] => (e.t === "+" ? e.a.flatMap(parts) : e.t === "neg" ? parts(e.a).map(pNeg) : split(toPoly(e)));
/** Còn ngoặc chưa nhân ra. */
const folded = (e: Node): boolean =>
  e.t === "^" ? parts(e.a).length > 1 : e.t === "*" ? parts(e.a).length > 1 || parts(e.b).length > 1 : e.t === "+" ? e.a.some(folded) : e.t === "neg" ? folded(e.a) : false;
/** Những gì học sinh phải tự tìm khi mở ngoặc: từng tích riêng, và dòng đã khai triển. */
function expansion(side: Node): { terms: Poly[]; lines: Poly[] } {
  const terms: Poly[] = [], lines: Poly[] = [];
  const walk = (e: Node, s: Q) => {
    if (e.t === "+") e.a.forEach((a) => walk(a, s));
    else if (e.t === "neg") walk(e.a, qNeg(s));
    else if (e.t === "/") walk(e.a, s);
    else if ((e.t === "*" || e.t === "^") && folded(e)) {
      const a = parts(e.a), b = e.t === "*" ? parts(e.b) : a, all = pScale(toPoly(e), s);
      a.forEach((u, i) => b.forEach((v, j) => { const w = pScale(pMul(u, v), s); terms.push(w); if (e.t === "^" && i !== j) terms.push(pScale(w, q(2))); }));
      terms.push(...split(all)); lines.push(all);
      walk(e.a, q(1)); if (e.t === "*") walk(e.b, q(1));
    }
  };
  walk(side, q(1));
  if (folded(side)) { const p = toPoly(side); terms.push(...split(p)); lines.push(p); }
  return { terms, lines };
}

const NUM = "[+\\-±\\s]*\\d+(?:\\s*/\\s*\\d+|[.,]\\d+)?(?!\\s*[\\dx²³(])";
const NUMS = `(${NUM}(?:\\s*(?:và|hoặc|hay|[,;])\\s*${NUM})*)`;
/** Các cách nói "đây là nghiệm" kèm một số. */
const CLAIMS = [
  `(?:nghiệm|đáp án|đáp số|cần tìm)[^.?!]{0,60}?(?:=|:|${word("là")})[^.?!,;\\d]{0,15}?${NUMS}`,
  `(?:kết quả|ẩn|(?<!\\p{L})x)[^.?!\\d]{0,40}?(?:=|:|→|≈|${word("là|ra|được|thành|nhận|giá trị")})(?!\\s+nhau)[^.?!,;\\d]{0,15}?${NUMS}`,
  `(?:nghiệm|đáp án|đáp số)(?:\\s+số)?\\s*${NUMS}`,
  `${word("thử|thay|thế")}[^.?!\\d]{0,20}?${NUMS}\\s*(?=vào|em|nhé|thì|cho|[,.?!]|$)`,
  `${NUMS}[^.?!\\d]{0,20}?(?:=|là|thỏa|thoả)[^.?!\\d]{0,12}?(?:nghiệm|đáp án|đáp số|kết quả|mãn)`,
].map((s) => new RegExp(s, "gu"));
/** Khóa của mọi số trong đoạn, tính cả hai dấu khi viết ±. */
function rootKeys(s: string): string[] {
  return [...s.matchAll(new RegExp(NUM, "gu"))].flatMap((m) => {
    try {
      const v = pEval(exprPoly(m[0].replace(/[+\-±\s]/g, "")), q(0)), both = /±|\+\s*-/.test(m[0]);
      return (both ? [v, qNeg(v)] : [m[0].includes("-") ? qNeg(v) : v]).map((x) => `${x.n}/${x.d}`);
    } catch { return []; }
  });
}

/**
 * Trả về lý do chặn, hoặc null nếu không thấy dấu hiệu lộ đáp án.
 * Thà chặn nhầm (đã có gợi ý mẫu thay thế) còn hơn để lọt. Lời văn tự do thì không thể bắt hết.
 */
export function screen(text: string, c: FixContext, tier: number): string | null {
  if (text.length > 420) return "quá dài";
  if (!text.includes("?")) return "không phải câu hỏi gợi mở";
  if (/https?:|www\./i.test(text)) return "có liên kết lạ";
  const clean = normalize(text), sources = [c.problem, c.lastGood, c.wrongLine, template(c, tier)].map(normalize);
  if (clean.includes("\\")) return "có ký hiệu lạ";
  const strip = (s: string) => s.replace(/\s/g, "");
  const known = sources.map(strip).join("|");
  if (clean.includes("√") && !known.includes("√")) return "lộ đáp án";
  // Chỉ coi là đã biết khi khớp trọn cụm: "x = 1" không nằm trong "4x = 13".
  const isKnown = (s: string) => { for (let i = known.indexOf(s); i >= 0; i = known.indexOf(s, i + 1)) if (!/[\dx)]/.test(known[i - 1] ?? "") && !/[\dx(²³/]/.test(known[i + s.length] ?? "")) return true; return false; };

  const good = parseLine(c.lastGood);
  const sides = good.kind === "expr" ? [good.e] : good.kind === "eqs" ? good.eqs.flatMap((e) => [e.l, e.r]) : [];
  const found = sides.map(expansion);
  const secrets = found.flatMap((f) => f.lines).filter((p) => deg(p) > 0);
  if (good.kind === "expr" && deg(toPoly(good.e)) > 0) secrets.push(toPoly(good.e));

  // Nghiệm đúng, trừ nghiệm mà em đã tự viết ra.
  const roots = good.kind === "eqs" ? solve(good) ?? [] : [];
  const answers = new Set(roots.map((r) => r.key));
  try { const w = parseLine(c.wrongLine); if (isSolved(w)) (solve(w) ?? []).forEach((r) => answers.delete(r.key)); } catch { /* dòng sai ngoài phạm vi */ }
  if (roots.some((r) => !r.rational) && /√|(?<!\p{L})căn(?!\p{L})/u.test(clean)) return "lộ đáp án";
  for (const re of CLAIMS) for (const m of clean.matchAll(re)) if (rootKeys(m[1]).some((k) => answers.has(k))) return "lộ đáp án";

  // Đơn thức của dòng đúng mà em chưa thấy ở đâu, hoặc đã thấy nhưng đang viết ngược dấu.
  const seen = sources.flatMap(monosIn), wrote = monosIn(sources[2]);
  const hidden = found.flatMap((f) => f.terms).map((p) => mono(p))
    // Số 1 đứng riêng xuất hiện trong gần như mọi câu tiếng Việt ("một cặp") nên không coi là bí mật.
    .filter((m) => m.key !== "0:1");
  const secretKeys = new Set(hidden.filter((h) => !seen.some((k) => k.key === h.key)).map((h) => h.key));
  const flipped = hidden.filter((h) => wrote.some((w) => w.key === h.key && w.neg !== h.neg) && !seen.some((k) => k.key === h.key && k.signed && k.neg === h.neg));
  for (const m of monosIn(clean)) {
    if (secretKeys.has(m.key)) return "lộ số hạng cần tìm";
    if (m.signed && flipped.some((f) => f.key === m.key && f.neg === m.neg)) return "lộ dấu cần tìm";
  }

  for (const m of clean.matchAll(/[0-9x()+\-·^²³=/ ]{3,}/g)) {
    const seg = m[0].trim().replace(/^[=+/·)\s]+|[=+/·(\-\s]+$/g, "");
    if (!/[0-9x]/.test(seg) || seg.length < 3 || isKnown(strip(seg))) continue;
    let l: Line;
    try { l = parseLine(seg); } catch { continue; }
    if (l.kind === "eqs") {
      for (const e of l.eqs) {
        const p = toPoly(e.l), r = toPoly(e.r);
        if (deg(p) < 1 && deg(r) < 1 && !pEq(p, r)) return "có phép tính sai";
        if (secrets.some((s) => (pEq(p, s) && !folded(e.l)) || (pEq(r, s) && !folded(e.r)))) return "lộ dòng đúng";
      }
      if (isSolved(l) && (solve(l) ?? []).some((r) => answers.has(r.key))) return "lộ đáp án";
      try { if (good.kind === "eqs" && sameMeaning(good, l)) return "lộ dòng đúng"; } catch { /* khác dạng */ }
    } else if (l.kind === "expr" && !folded(l.e) && secrets.some((s) => pEq(exprPoly(seg), s))) return "lộ dòng đúng";
  }
  return null;
}
