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
test("chặn đáp án nói bằng lời", () => {
  const bad = [
    "Em còn thiếu số hạng 6x ở giữa, em thấy chưa?",
    "Số hạng giữa là hai lần ba x, tức sáu x, đúng không?",
    "Nghiệm là số 2, em thử lại nhé?",
    "Kết quả bằng hai phải không em?",
    "x bằng 2 đúng không?",
    "Hai ô dấu hỏi đều là 3x đúng không?",
    "Phải cộng thêm 6x vào vế trái chứ?",
    // Các biến thể gần với bảy câu trên
    "Số hạng giữa là hai lần ba x đúng không?",
    "Em thiếu sáu x phải không?",
    "Em thiếu 6.x phải không?",
    "Em thiếu 6 nhân với x phải không?",
    "Em thiếu \\(6 \\cdot x\\) phải không?",
    "Phương trình có nghiệm 2 đúng không?",
    "Nghiệm của phương trình này là hai, em thấy chưa?",
    "Số 2 là nghiệm đúng không em?",
    "Em thử thay số 2 vào đề xem sao?",
    "Hai x bằng bốn phải không em?",
    "ĐÁP ÁN LÀ HAI nhé em?",
    "Em thử với số 2 xem?",
    "Em quên hai lần tích của x và 3 à?",
    "Nghiệm lớn hơn 1 là 2 phải không?",
    "x nhận giá trị 2 đúng không?",
    "Em thiếu 6 ẩn x đúng không?",
    "Số cần tìm là 2 đúng không?",
  ];
  for (const b of bad) assert.ok(screen(b, c, 1), b);
});
test("chặn nghiệm âm, phân số và số lớn viết bằng chữ", () => {
  const at = (problem: string, wrongLine: string, rule: FixContext["rule"] = null): FixContext => ({ problem, lastGood: problem, wrongLine, rule });
  assert.ok(screen("x bằng âm ba đúng không?", at("2x = −6", "x = −8", "L4"), 1));
  assert.ok(screen("Kết quả là bảy phần hai phải không?", at("2x = 7", "x = 5", "L4"), 1));
  assert.ok(screen("Kết quả là ba rưỡi phải không?", at("2x = 7", "x = 5", "L4"), 1));
  assert.ok(screen("Em còn thiếu x bằng không đúng không?", at("x² = 3x", "x = 3", "N1"), 1));
  assert.ok(screen("Số hạng giữa là hai mươi tư x phải không?", at("(3x − 4)²", "9x² + 16", "S1"), 1));
});
test("chặn lộ dấu và lộ tích của ngoặc bậc nhất", () => {
  const p = "4(x − 2) − 2(x − 5) = 10", l2: FixContext = { problem: p, lastGood: p, wrongLine: "4x − 8 − 2x − 10 = 10", rule: "L2" };
  assert.ok(screen("Chỗ này phải là cộng 10 chứ?", l2, 1));
  assert.ok(screen("Bỏ ngoặc ra −2x + 10 đúng không?", l2, 1));
  assert.equal(screen("Trước ngoặc là dấu trừ, vậy số 10 mang dấu gì?", l2, 1), null);
  const l1: FixContext = { problem: "3(x + 4) = 18", lastGood: "3(x + 4) = 18", wrongLine: "3x + 4 = 18", rule: "L1" };
  assert.ok(screen("Ba nhân bốn là mười hai, đúng không?", l1, 1));
});
test("câu gợi mở có số viết bằng chữ vẫn qua", () => {
  for (const g of ["Em thử x bằng một vào hai dòng, hai kết quả có bằng nhau không?", "Hai vế có bằng nhau không em?", "Em nhân hai ngoặc với nhau thì được mấy tích?", "Em thử tính lại hai vế khi x = 1 nhé?"])
    assert.equal(screen(g, c, 1), null, g);
});
