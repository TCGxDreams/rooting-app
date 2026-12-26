import test from "node:test";
import assert from "node:assert/strict";
import { parseLine, rootsStr, sameMeaning, solve } from "../lib/algebra";
import { RULES, buildQuestion, makePair, squareGrid } from "../lib/rules";
import { checkFix, decide, diagnose, judge } from "../lib/diagnose";

const S = (s: string) => rootsStr(solve(parseLine(s)));
test("giải phương trình", () => {
  assert.equal(S("(x+3)² = x² + 4x + 13"), "x = 2");
  assert.equal(S("(2x − 3)^2 = 4x^2 - 9x + 27"), "x = −6");
  assert.equal(S("x² = 3x"), "x = 0 hoặc x = 3");
  assert.equal(S("(x+2)²=13"), "x = −2 + √13 hoặc x = −2 − √13");
  assert.equal(S("x²+1=0"), "vô nghiệm");
  assert.equal(S("2(x+1)=2x+2"), "mọi x đều là nghiệm");
  assert.equal(S("x³ − 6x² + 11x − 6 = 0"), "x = 1 hoặc x = 2 hoặc x = 3");
  assert.equal(S("1,5x = 3"), "x = 2");
});
test("so hai dòng", () => {
  const same = (a: string, b: string) => sameMeaning(parseLine(a), parseLine(b));
  assert.ok(same("x² = 3x", "x(x−3) = 0")); assert.ok(same("x(x−3)=0", "x = 0 hoặc x = 3"));
  assert.ok(!same("x² = 3x", "x = 3")); assert.ok(same("(x−1)²=9", "x − 1 = ±3")); assert.ok(same("x²=9", "S = {3; -3}"));
});
const D = (p: string, ...l: string[]) => { const d = diagnose(p, l); return [d.wrongAt, d.hypotheses.join()]; };
test("dòng sai đầu tiên và quy tắc", () => {
  const A = "(x+3)² = x² + 4x + 13";
  assert.deepEqual(D(A, "x² + 9 = x² + 4x + 13", "9 = 4x + 13", "x = −1"), [0, "S1"]);
  assert.deepEqual(D(A, "x² + 6x + 9 = x² + 4x + 13", "2x = 4", "x = 2"), [-1, ""]);
  assert.deepEqual(D(A, "x² + 3x + 9 = x² + 4x + 13"), [0, "S3"]);
  assert.deepEqual(D(A, "x² + 6x + 6 = x² + 4x + 13"), [0, "S7"]);
  assert.deepEqual(D(A, "x² + 6x + 9 = x² + 4x + 13", "2x = 22"), [1, "L3"]);
  assert.deepEqual(D(A, "x² + 6x + 9 = x² + 4x + 13", "2x = 5"), [1, ""]);
  assert.deepEqual(D("4(x − 2) − (x − 5) = 9", "4x − 8 − x − 5 = 9"), [0, "L2"]);
  assert.deepEqual(D("4(x − 2) − (x − 5) = 9", "4x − 2 − x + 5 = 9"), [0, "L1"]);
  assert.deepEqual(D("x² = 3x", "x = 3"), [0, "N1"]);
  assert.deepEqual(D("(x − 1)² = 9", "x − 1 = 3"), [0, "N2"]);
  assert.deepEqual(D("3x = 12", "x = 9"), [0, "L4"]);
  assert.deepEqual(D("4x = 2", "x = 2"), [0, "L5"]);
});
test("ví dụ trong proposal", () => {
  const a = buildQuestion("Khai triển", "(3x − 4)²", "square")!, b = buildQuestion("Giải", "(2x − 3)² = 4x² − 9x + 27", "square")!;
  assert.equal(a.correct, "9x² − 24x + 16"); assert.equal(a.predictions.S1, "9x² + 16");
  assert.equal(b.correct, "x = −6"); assert.equal(b.predictions.S1, "x = 2");
  assert.equal(Object.keys(a.predictions).length, 8);
  assert.deepEqual(decide([a, b], ["9x²+16", "x=2"], ["S1"]), { kind: "supported", rule: "S1" });
  assert.deepEqual(decide([a, b], ["9x²−24x+16", "-6"], ["S1"]), { kind: "slip" });
  assert.deepEqual(decide([a, b], ["9x²+16", "x=-6"], ["S1"]), { kind: "unclear" });
});
test("14 trong 54 câu tách được cả 8 quy tắc, không câu nào có k = 1", () => {
  const g = squareGrid(); assert.equal(g.length, 54); assert.equal(g.filter((x) => x.ok).length, 14); assert.ok(g.every((x) => !x.ok || x.k > 1));
});
test("mọi quy tắc đều sinh được cặp câu, dự đoán khớp chính nó", () => {
  for (const r of [...RULES.map((x) => x.id)]) for (let s = 0; s < 40; s++) {
    const p = makePair(r, "t" + s);
    assert.notEqual(p[0].text, p[1].text);
    for (const x of p) {
      assert.notEqual(x.predictions[r], x.correct);
      assert.deepEqual(judge(x.text, x.predictions[r]!, [r]), { kind: "match", rule: r }, `${r} ${x.text} ${x.predictions[r]}`);
      assert.equal(judge(x.text, x.correct, [r]).kind, "correct");
    }
  }
});
test("chưa có giả thuyết vẫn sinh được câu", () => { for (const f of ["square", "linear", "roots"] as const) for (let s = 0; s < 40; s++) assert.equal(makePair(null, "n" + s, [], f).length, 2); });
test("sửa dòng", () => {
  const A = "(x+3)² = x² + 4x + 13", w = "x² + 9 = x² + 4x + 13";
  assert.deepEqual(checkFix(A, w, "x²+6x+9 = x²+4x+13"), { kind: "right", done: false });
  assert.deepEqual(checkFix(A, w, "(x+3)² = x²+6x+9"), { kind: "identity" });
  assert.deepEqual(checkFix(A, w, A), { kind: "repeat" });
  assert.deepEqual(checkFix(A, w, "x = 2"), { kind: "right", done: true });
  assert.deepEqual(checkFix(A, w, "x²+3x+9 = x²+4x+13"), { kind: "wrong", rule: "S3" });
  assert.equal(checkFix(A, w, "chào thầy").kind, "unread");
});
import { createHash } from "node:crypto";
import { sha256 } from "../lib/sha256";
test("sha256 khớp node:crypto", () => { for (const s of ["", "abc", "Dự đoán x² + 9", "a".repeat(119), "é".repeat(200)]) assert.equal(sha256(s), createHash("sha256").update(s).digest("hex")); });
