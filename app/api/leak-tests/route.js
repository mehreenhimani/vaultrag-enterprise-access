import { runLeakTests } from "../../../lib/rag.js";

export const runtime = "nodejs";

export async function POST() {
  return Response.json(runLeakTests());
}
