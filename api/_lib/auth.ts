import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth } from "./firebaseAdmin.js";
import { parseUserRole, type UserRole } from "../../shared/schemas/common.js";

export async function verifyBearerToken(
  req: VercelRequest
): Promise<DecodedIdToken | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    return await getAdminAuth().verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function requireRole(
  req: VercelRequest,
  res: VercelResponse,
  allowed: readonly UserRole[]
): Promise<DecodedIdToken | null> {
  const decoded = await verifyBearerToken(req);
  if (!decoded) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }

  const role = parseUserRole(decoded.role);
  if (!allowed.includes(role)) {
    res.status(403).json({ error: "Forbidden: insufficient role" });
    return null;
  }

  return decoded;
}
