import "server-only";
import { hedge } from "./hedge";
/**
 * Chọn dịch vụ model. Thứ tự: VNPT AI → OpenRouter (model miễn phí) → không có.
 * Cả hai đều dùng giao thức chat/completions. Key chỉ nằm trên máy chủ.
 */
export type Provider = "vnpt" | "openrouter";
interface Config { id: Provider; url: string; key: string; text: string[]; vision: string[] }
const list = (s: string | undefined, d = "") => (s || d).split(",").map((x) => x.trim()).filter(Boolean);
// Model tự chọn đứng trước, danh sách mặc định nối sau, để một model sập không làm mất cả tính năng.
const FREE_TEXT = "google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,openrouter/free";
const FREE_VISION = "google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-super-vl:free,openrouter/free";
const withBackup = (own: string, free: string) => [...new Set([...list(own), ...list(free)])];
const env = (k: string) => process.env[k]?.trim() || "";

export function configs(): Config[] {
  const out: Config[] = [];
  if (env("VNPTAI_API_KEY") && env("VNPTAI_BASE_URL") && env("VNPTAI_MODEL"))
    out.push({ id: "vnpt", url: env("VNPTAI_BASE_URL"), key: env("VNPTAI_API_KEY"), text: list(env("VNPTAI_MODEL")), vision: list(env("VNPTAI_VISION_MODEL")) });
  if (env("OPENROUTER_API_KEY"))
    out.push({
      id: "openrouter", url: env("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1", key: env("OPENROUTER_API_KEY"),
      text: withBackup(env("OPENROUTER_MODEL"), FREE_TEXT),
      vision: withBackup(env("OPENROUTER_VISION_MODEL"), FREE_VISION),
    });
  return out;
}
export function status() {
  const c = configs();
  return { text: c.find((x) => x.text.length)?.id ?? null, vision: c.find((x) => x.vision.length)?.id ?? null };
}

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface Msg { role: "system" | "user" | "assistant"; content: string | Part[] }

/** Gọi một model. Trả null khi lỗi, để lượt gọi chuyển sang model kế tiếp. */
async function ask(c: Config, model: string, messages: Msg[], maxTokens: number, signal: AbortSignal): Promise<string | null> {
  const t = Date.now(), log = (s: string) => console.info(`[llm] ${c.id} ${model}: ${s} (${((Date.now() - t) / 1000).toFixed(1)} giây)`);
  // Chép ảnh và diễn đạt lại gợi ý không cần suy luận dài, tắt đi cho nhanh. openrouter/free tự chọn model nên không ép.
  const extra = c.id !== "openrouter" ? {} : { reasoning: model === "openrouter/free" ? { exclude: true } : { effort: "none" } };
  try {
    const res = await fetch(`${c.url.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json", ...(c.id === "openrouter" ? { "X-Title": "ROOTING demo" } : {}) },
      body: JSON.stringify({ model, ...extra, messages, temperature: 0.3, max_tokens: maxTokens }),
      signal,
    });
    if (!res.ok) { log(`HTTP ${res.status}`); return null; }
    const text = String((await res.json())?.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    log(text ? "xong" : "trả lời rỗng");
    return text || null;
  } catch (e) { log((e as Error).name); return null; }
}

/** Thử lần lượt VNPT rồi OpenRouter. `accept` loại câu trả lời không dùng được, để model kế tiếp thử tiếp. */
export async function chat(messages: Msg[], o: { vision?: boolean; maxTokens?: number; budgetMs?: number; gapMs?: number; accept?: (text: string) => boolean } = {}): Promise<{ text: string; provider: Provider } | null> {
  const calls = configs().flatMap((c) => (o.vision ? c.vision : c.text).map((m) => async (signal: AbortSignal) => {
    const text = await ask(c, m, messages, o.maxTokens ?? 1200, signal);
    return text && (!o.accept || o.accept(text)) ? { text, provider: c.id } : null;
  }));
  return hedge(calls, { gapMs: o.gapMs ?? 5000, budgetMs: o.budgetMs ?? 22000 });
}
export function parseJson(s: string): unknown {
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

// Giới hạn đơn giản theo IP để trang công khai không bị dùng hết lượt miễn phí.
const hits = new Map<string, number[]>();
export function limited(req: Request, max = 15): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now(), h = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  h.push(now); hits.set(ip, h);
  if (hits.size > 2000) hits.clear();
  return h.length > max;
}
