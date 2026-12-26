import { status } from "@/lib/llm";
export const dynamic = "force-dynamic";
export const GET = () => Response.json(status());
