import { chat, limited, parseJson } from "@/lib/llm";
import { diagnose } from "@/lib/diagnose";
export const maxDuration = 30;
export async function POST(req: Request) {
  if (limited(req, 8)) return Response.json({ error: "Đợi một phút rồi thử lại." }, { status: 429 });
  const b = await req.json().catch(() => null) as { problem?: string; lines?: string[] } | null;
  const problem = String(b?.problem ?? "").slice(0, 160), lines = (Array.isArray(b?.lines) ? b.lines : []).slice(0, 14).map((l) => String(l).slice(0, 160));
  let from: string, to: string;
  try { const d = diagnose(problem, lines); if (d.wrongAt < 0) throw 0; from = d.wrongAt ? lines[d.wrongAt - 1] : problem; to = lines[d.wrongAt]; }
  catch { return Response.json({ error: "Bài này không có dòng sai để phân tích." }, { status: 400 }); }
  const out = await chat([
    { role: "system", content: `Bạn hỗ trợ giáo viên Toán THCS Việt Nam. Từ dòng đúng và dòng sai liền sau, nêu MỘT quy tắc sai mà học sinh có thể đã dùng. Nếu giống lỗi tính nhẩm hơn là hiểu sai, nói đúng như vậy. Không suy diễn về tính cách học sinh. Chỉ trả JSON: {"name": "tên lỗi, tối đa 8 từ", "belief": "điều em có thể đang nghĩ, một câu", "check": "một câu giáo viên nên hỏi em"}. Không dùng LaTeX.` },
    { role: "user", content: `Đề: ${problem}\nDòng đúng: ${from}\nDòng sai: ${to}` },
  ], { maxTokens: 900 });
  const j = out && parseJson(out.text) as Record<string, unknown> | null;
  if (!out || !j?.name) return Response.json({ error: "Chưa có model nào trả lời. Thầy cô có thể tự ghi nhận xét." }, { status: 503 });
  const s = (v: unknown) => String(v ?? "").slice(0, 240);
  return Response.json({ name: s(j.name), belief: s(j.belief), check: s(j.check), source: out.provider });
}
