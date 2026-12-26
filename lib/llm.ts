import "server-only";
/**
 * Chọn dịch vụ model. Thứ tự: VNPT AI → OpenRouter (model miễn phí) → không có.
 * Cả hai đều dùng giao thức chat/completions. Key chỉ nằm trên máy chủ.
 */
export type Provider = "vnpt" | "openrouter";
interface Config { id: Provider; url: string; key: string; text: string[]; vision: string[] }
const list = (s: string | undefined, d = "") => (s || d).split(",").map((x) => x.trim()).filter(Boolean);
const env = (k: string) => process.env[k]?.trim() || "";

export function configs(): Config[] {
  const out: Config[] = [];
  if (env("VNPTAI_API_KEY") && env("VNPTAI_BASE_URL") && env("VNPTAI_MODEL"))
    out.push({ id: "vnpt", url: env("VNPTAI_BASE_URL"), key: env("VNPTAI_API_KEY"), text: list(env("VNPTAI_MODEL")), vision: list(env("VNPTAI_VISION_MODEL")) });
  if (env("OPENROUTER_API_KEY"))
    out.push({
      id: "openrouter", url: env("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1", key: env("OPENROUTER_API_KEY"),
      text: list(env("OPENROUTER_MODEL"), "google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,openrouter/free"),
      vision: list(env("OPENROUTER_VISION_MODEL"), "google/gemma-4-31b-it:free,nvidia/nemotron-3.5-super-vl:free,openrouter/free"),
    });
  return out;
}
export function status() {
  const c = configs();
  return { text: c.find((x) => x.text.length)?.id ?? null, vision: c.find((x) => x.vision.length)?.id ?? null };
}

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface Msg { role: "system" | "user" | "assistant"; content: string | Part[] }

export async function chat(messages: Msg[], o: { vision?: boolean; maxTokens?: number; budgetMs?: number } = {}): Promise<{ text: string; provider: Provider } | null> {
  const end = Date.now() + (o.budgetMs ?? 22000);
  for (const c of configs()) {
    const models = o.vision ? c.vision : c.text;
    // OpenRouter tự chuyển model khi nhận danh sách; dịch vụ khác thì thử lần lượt.
    const tries = c.id === "openrouter" ? [models.slice(0, 3)] : models.map((m) => [m]);
    for (const ms of tries) {
      const left = end - Date.now();
      if (!ms.length || left < 1500) break;
      try {
        const res = await fetch(`${c.url.replace(/\/+$/, "")}/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json", ...(c.id === "openrouter" ? { "X-Title": "ROOTING demo" } : {}) },
          body: JSON.stringify({ model: ms[0], ...(c.id === "openrouter" ? { models: ms, reasoning: { exclude: true } } : {}), messages, temperature: 0.3, max_tokens: o.maxTokens ?? 1200 }),
          signal: AbortSignal.timeout(left),
        });
        if (!res.ok) { console.error(`[llm] ${c.id} HTTP ${res.status}`); continue; }
        const data = await res.json();
        const text = String(data?.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
        // Danh sách dự phòng nhiều model, nên ghi lại model nào thật sự trả lời.
        if (text) { console.info(`[llm] ${c.id}: ${data?.model ?? ms[0]}`); return { text, provider: c.id }; }
      } catch (e) { console.error(`[llm] ${c.id}: ${(e as Error).name}`); }
    }
  }
  return null;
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
