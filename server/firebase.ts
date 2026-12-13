import { initializeApp, cert, type App } from "firebase-admin/app";
import { getFirestore as getAdminFirestore, FieldValue as AdminFieldValue } from "firebase-admin/firestore";
import { getStorage as getAdminStorage } from "firebase-admin/storage";
import fs from "fs";
import path from "path";

let app: App | null = null;

function parseServiceAccount(raw: string, name: string) {
  let serviceAccount: any;
  try {
    serviceAccount = JSON.parse(raw);
  } catch {
    // Don't include the value: it is a secret.
    throw new Error(`${name} is not valid JSON. Paste the whole service-account file content as the value.`);
  }
  // Some dashboards keep the key's "\n" escaped twice.
  if (typeof serviceAccount.private_key === "string") {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }
  return serviceAccount;
}

function initFirebase() {
  if (app) return app;
  let serviceAccount: any;
  const json = process.env.FIREBASE_ADMIN_CREDENTIALS_JSON;
  const credentials = process.env.FIREBASE_ADMIN_CREDENTIALS;
  if (json) {
    serviceAccount = parseServiceAccount(json, "FIREBASE_ADMIN_CREDENTIALS_JSON");
  } else if (credentials && credentials.trim().startsWith("{")) {
    // The JSON itself was pasted into FIREBASE_ADMIN_CREDENTIALS: accept it.
    serviceAccount = parseServiceAccount(credentials, "FIREBASE_ADMIN_CREDENTIALS");
  } else if (credentials) {
    const fullPath = path.resolve(process.cwd(), credentials);
    if (!fs.existsSync(fullPath)) {
      throw new Error("FIREBASE_ADMIN_CREDENTIALS points to a file that doesn't exist. Set FIREBASE_ADMIN_CREDENTIALS_JSON instead.");
    }
    serviceAccount = parseServiceAccount(fs.readFileSync(fullPath, "utf-8"), "The FIREBASE_ADMIN_CREDENTIALS file");
  } else {
    throw new Error("FIREBASE_ADMIN_CREDENTIALS_JSON is not set");
  }

  app = initializeApp({
    credential: cert(serviceAccount),
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  });
  return app;
}

export function getFirestore() {
  initFirebase();
  const db = getAdminFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return db;
}

export function getStorageBucket() {
  initFirebase();
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  const bucket = getAdminStorage().bucket(bucketName);
  return bucket;
}

export const FieldValue = AdminFieldValue;

/**
 * Verifies a Firebase ID token from the app's Google sign-in and returns its uid/email.
 * Only needs the project id, so it works even without service-account credentials.
 */
export async function verifyFirebaseIdToken(idToken: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getAuth } = require("firebase-admin/auth");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getApps } = require("firebase-admin/app");
  if (!app) {
    const hasCredentials = !!(process.env.FIREBASE_ADMIN_CREDENTIALS_JSON || process.env.FIREBASE_ADMIN_CREDENTIALS);
    if (hasCredentials) initFirebase();
    else if (!getApps().length) {
      app = initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "rgpv-01" });
    }
  }
  const decoded = await getAuth(app || undefined).verifyIdToken(idToken);
  return { uid: decoded.uid as string, email: (decoded.email as string | undefined) || null };
}
