import { DOCUMENTS, USERS, getUser, canAccess, buildChunks } from "../../../lib/rag.js";

export const runtime = "nodejs";

// Document catalogue metadata only — never document content for locked docs.
// Demo note: titles of locked docs are shown so the permission badges are
// visible; a production catalogue would hide restricted titles entirely.
export async function GET(req) {
  const userId = new URL(req.url).searchParams.get("userId");
  const user = getUser(userId) || USERS[0];
  const chunks = buildChunks();
  const documents = DOCUMENTS.map((doc) => {
    const docChunks = chunks.filter((c) => c.docId === doc.id);
    const unlocked = docChunks.some((c) => canAccess(user, c));
    return {
      id: doc.id, title: doc.title, department: doc.department,
      departments: doc.departments, minRole: doc.minRole, groups: doc.groups,
      confidential: doc.confidential, chunkCount: docChunks.length, unlocked,
    };
  });
  return Response.json({
    user, users: USERS, documents,
    unlockedCount: documents.filter((d) => d.unlocked).length,
    totalDocuments: documents.length,
  });
}
