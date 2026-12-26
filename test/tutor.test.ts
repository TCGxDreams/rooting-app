import test from "node:test";
import assert from "node:assert/strict";
import { screen, template, type FixContext } from "../lib/tutor";
import { RULES, makePair, replay } from "../lib/rules";
import { parseLine } from "../lib/algebra";
const c: FixContext = { problem: "(x + 3)² = x² + 4x + 13", lastGood: "(x + 3)² = x² + 4x + 13", wrongLine: "x² + 9 = x² + 4x + 13", rule: "S1" };
test("gợi ý mẫu luôn qua được bộ lọc", () => {
  for (const t of [1, 2, 3]) assert.equal(screen(template(c, t), c, t), null, template(c, t));
  assert.match(template(c, 1), /x = 1 vào \(x \+ 3\)², rồi vào x² \+ 9/);
});
test("chặn tin nhắn lộ đáp án", () => {
  const bad = ["Nghiệm là x = 2, em thấy chưa?", "Đáp án x=2 nhé?", "(x + 3)² = x² + 6x + 9 đúng không em?", "Kết quả phải là x² + 6x + 9, em thấy không?", "Em viết x^2 + 6x + 9 = x^2 + 4x + 13 nhé?", "Rút gọn được 2x = 4, đúng không?", "Vì 4² = 15 nên sao em?", "Em làm tiếp đi.", "Xem http://a.b nhé?", "Ta có $x^2+6x+9$ phải không?", "Em thấy 6x + x² + 9 chưa?"];
  for (const b of bad) assert.ok(screen(b, c, 1), b);
});
test("cho qua câu hỏi gợi mở", () => {
  for (const g of ["Thử x = 1 vào (x + 3)² và vào x² + 9, em thấy hai kết quả có giống nhau không?", "Khi x = 1 thì (1 + 3)² = 16. Còn dòng của em cho bao nhiêu?", "(x + 3)² nghĩa là nhân (x + 3) với số nào?", "Em viết (x + 3)(x + 3) rồi nhân từng cặp, được mấy tích?"])
    assert.equal(screen(g, c, 1), null, g);
});
test("mọi quy tắc đều có đủ 3 bậc gợi ý an toàn", () => {
  for (const r of RULES) {
    const x = makePair(r.id, "z")[1];
    const out = replay(r.id, parseLine(x.text)); if (!out.length) continue;
    for (const t of [1, 2, 3]) { const ctx = { problem: x.text, lastGood: x.text, wrongLine: x.predictions[r.id]!, rule: r.id }; assert.equal(screen(template(ctx, t), ctx, t), null); }
  }
});
test("tính nhầm khi cả hai vế đổi thì không so từng vế", () => {
  const x: FixContext = { problem: c.problem, lastGood: "x² + 6x + 9 = x² + 4x + 13", wrongLine: "2x = 5", rule: null };
  for (const t of [1, 2, 3]) { assert.doesNotMatch(template(x, t), /x = 1/); assert.equal(screen(template(x, t), x, t), null); }
});
