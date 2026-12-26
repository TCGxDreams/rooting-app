"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { type Diagnosis, type Verdict, decide, diagnose } from "./diagnose";
import { type Question, type RuleId, buildQuestion, familyOf, makePair, ruleById } from "./rules";
import { sha256 } from "./sha256";

export interface Probe { qs: Question[]; lockedAt: string; hash: string; answers?: string[]; sure?: number }
export interface ChatMsg { who: "em" | "ai"; text: string; src?: string; blocked?: string }
export interface Round { qs: Question[]; answers?: string[]; ok?: boolean[] }
export interface Rec {
  id: string; problem: string; lines: string[];
  source: "mau" | "anh" | "go"; image?: string;
  confirmed: boolean; probe?: Probe; override?: Verdict;
  proposal?: { name: string; belief: string; check: string; source: string; approved?: boolean };
  fix: { chat: ChatMsg[]; tier: number; good: string[]; done: boolean };
  dispute?: string; rounds: Round[];
}
export type VerdictOrNone = Verdict | null;

export const lockText = (r: Pick<Rec, "id">, qs: Question[], hyp: RuleId[], at: string) =>
  JSON.stringify([r.id, at, qs.map((x) => [x.text, x.correct, hyp.map((h) => [h, x.predictions[h] ?? ""])])]);

export function lockProbe(r: Rec, at: string): Probe {
  const d = diagnose(r.problem, r.lines), h = d.hypotheses[0] ?? null;
  let qs: Question[] | null = null;
  // Hai câu ví dụ trong Mục 4.2 của proposal, dùng cho bài mẫu HS-07.
  if (r.id === "HS-07" && h === "S1") {
    const a = buildQuestion("Khai triển", "(3x − 4)²", "square"), b = buildQuestion("Giải phương trình", "(2x − 3)² = 4x² − 9x + 27", "square");
    if (a && b) qs = [a, b];
  }
  qs ??= makePair(h, r.id, [r.problem], familyOf(r.problem));
  return { qs, lockedAt: at, hash: sha256(lockText(r, qs, d.hypotheses, at)) };
}
export function verdictOf(r: Rec, d: Diagnosis = diagnose(r.problem, r.lines)): VerdictOrNone {
  if (r.override) return r.override;
  return r.probe?.answers ? decide(r.probe.qs, r.probe.answers, d.hypotheses) : null;
}
export type QuizState = "none" | "doing" | "passed" | "teacher";
export function quizState(r: Rec): QuizState {
  if (!r.rounds.length) return "none";
  if (r.rounds.some((x) => x.ok?.every(Boolean))) return "passed";
  return r.rounds.length >= 3 && r.rounds[2].ok ? "teacher" : "doing";
}
export function nextRound(r: Rec): Round {
  const d = diagnose(r.problem, r.lines);
  const used = [r.problem, ...(r.probe?.qs ?? []).map((x) => x.text), ...r.rounds.flatMap((x) => x.qs.map((y) => y.text))];
  return { qs: makePair(d.hypotheses[0] ?? null, `${r.id}#${r.rounds.length + 1}`, used, familyOf(r.problem)) };
}

// ---------- Dữ liệu mẫu ----------
const A = "(x + 3)² = x² + 4x + 13", B = "4(x − 2) − 2(x − 5) = 10", C = "x² = 3x";
type Seed = [string, string, string[], ("rule" | "slip" | "mixed")?, number?];
const SEEDS: Seed[] = [
  ["HS-01", A, ["x² + 6x + 9 = x² + 4x + 13", "2x = 4", "x = 2"]],
  ["HS-02", A, ["x² + 9 = x² + 4x + 13", "4x = −4", "x = −1"], "rule", 3],
  ["HS-03", B, ["4x − 8 − 2x − 10 = 10", "2x − 18 = 10", "2x = 28", "x = 14"], "rule", 2],
  ["HS-04", B, ["4x − 8 − 2x + 10 = 10", "2x + 2 = 10", "x = 4"]],
  ["HS-05", A, ["x² + 3x + 9 = x² + 4x + 13", "−x = 4", "x = −4"], "rule", 2],
  ["HS-06", C, ["x = 3"], "rule", 3],
  ["HS-07", A, ["x² + 9 = x² + 4x + 13", "9 = 4x + 13", "x = −1"]],
  ["HS-08", A, ["x² + 6x + 9 − x² − 4x − 13 = 0", "2x − 4 = 0", "x = 2"]],
  ["HS-09", A, ["x² + 9 = x² + 4x + 13", "−4 = 4x", "x = −1"], "rule", 3],
  ["HS-10", A, ["x² + 6x + 6 = x² + 4x + 13", "2x = 7", "x = 7/2"], "slip", 1],
  ["HS-11", B, ["4x − 8 − 2x − 10 = 10", "2x = 28", "x = 14"], "rule", 2],
  ["HS-12", C, ["x² − 3x = 0", "x(x − 3) = 0", "x = 0 hoặc x = 3"]],
  ["HS-13", A, ["x² + 9 = x² + 4x + 13", "4x = −4", "x = −1"], "rule", 1],
  ["HS-14", A, ["x² + 6x + 9 = x² + 4x + 13", "2x = 5", "x = 5/2"], "slip", 2],
  ["HS-15", B, ["4x − 8 − 2x + 10 = 10", "2x = 8", "x = 4"]],
  ["HS-16", A, ["x² + 9 = x² + 4x + 13", "x = −1"], "mixed", 1],
];
const SEED_TIME = "2026-12-26T01:15:00.000Z";
const fresh = (id: string, problem: string, lines: string[], source: Rec["source"], image?: string): Rec =>
  ({ id, problem, lines, source, image, confirmed: false, fix: { chat: [], tier: 0, good: [], done: false }, rounds: [] });
export function seed(): Rec[] {
  return SEEDS.map(([id, p, l, mode, sure]) => {
    const r = fresh(id, p, l, "mau");
    const d = diagnose(p, l);
    if (d.wrongAt < 0) r.confirmed = true;
    if (mode) {
      r.confirmed = true;
      r.probe = lockProbe(r, SEED_TIME);
      const h = d.hypotheses[0];
      r.probe.answers = r.probe.qs.map((x, i) => (mode === "rule" || (mode === "mixed" && i === 0) ? x.predictions[h]! : x.correct));
      r.probe.sure = sure;
    }
    return r;
  });
}

interface Store {
  recs: Rec[]; ready: boolean;
  get: (id: string) => Rec | undefined;
  update: (id: string, f: (r: Rec) => Rec) => void;
  add: (problem: string, lines: string[], source: Rec["source"], image?: string) => string;
  put: (r: Rec) => void; reset: () => void; saveFailed: boolean;
}
const Ctx = createContext<Store | null>(null);
const KEY = "rooting-v1";
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [recs, setRecs] = useState<Rec[]>(seed);
  const [ready, setReady] = useState(false);
  const [saveFailed, setFailed] = useState(false);
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) { const v = JSON.parse(s); if (Array.isArray(v) && v.length) setRecs(v); } } catch { /* dùng dữ liệu mẫu */ }
    setReady(true);
  }, []);
  useEffect(() => { if (!ready) return; try { localStorage.setItem(KEY, JSON.stringify(recs)); setFailed(false); } catch { setFailed(true); } }, [recs, ready]);
  const update = useCallback((id: string, f: (r: Rec) => Rec) => setRecs((rs) => rs.map((r) => (r.id === id ? f(r) : r))), []);
  const v = useMemo<Store>(() => ({
    recs, ready, saveFailed, update,
    get: (id) => recs.find((r) => r.id === id),
    add: (p, l, s, img) => {
      const n = Math.max(0, ...recs.map((r) => +(/^HS-(\d+)$/.exec(r.id)?.[1] ?? 0))) + 1;
      const id = `HS-${String(n).padStart(2, "0")}`;
      setRecs((rs) => [...rs, fresh(id, p, l, s, img)]);
      return id;
    },
    put: (r) => setRecs((rs) => (rs.some((x) => x.id === r.id) ? rs.map((x) => (x.id === r.id ? r : x)) : [...rs, r])),
    reset: () => setRecs(seed()),
  }), [recs, ready, saveFailed, update]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useStore = () => useContext(Ctx)!;

// ---------- Liên kết QR: mang theo bài làm, không mang tên hay dự đoán ----------
export function packLink(r: Rec): string {
  const bytes = new TextEncoder().encode(JSON.stringify([r.id, r.problem, r.lines]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unpackLink(s: string): Rec | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const [id, p, l] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (!/^HS-\d{2,4}$/.test(id) || typeof p !== "string" || !Array.isArray(l) || l.length > 14) return null;
    const lines = l.map((x: unknown) => String(x).slice(0, 160));
    diagnose(p.slice(0, 160), lines);
    return { ...fresh(id, p.slice(0, 160), lines, "go"), confirmed: true };
  } catch { return null; }
}
export const SURE = ["", "Đoán", "Khá chắc", "Rất chắc"];
export { ruleById };
