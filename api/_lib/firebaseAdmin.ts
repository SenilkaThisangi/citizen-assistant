import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let adminApp: App | null = null;

export function getFirebaseAdmin(): App | null {
  if (adminApp) return adminApp;

  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  adminApp = initializeApp({
    credential: cert({ projectId, clientEmail, privateKey })
  });
  return adminApp;
}

export function getAdminAuth() {
  const app = getFirebaseAdmin();
  if (!app) throw new Error("Firebase Admin is not configured.");
  return getAuth(app);
}

export function getAdminDb() {
  const app = getFirebaseAdmin();
  if (!app) throw new Error("Firebase Admin is not configured.");
  return getFirestore(app);
}
