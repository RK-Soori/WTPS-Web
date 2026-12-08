import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyBE6O4FHHAHBRx8E1rEVpPJqnS8U0l5mck",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "wps-web-23713.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "wps-web-23713",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "wps-web-23713.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1077539226756",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1077539226756:web:2172e46fbd398985872ed1",
};

// ── Primary Firebase App ────────────────────────────────────────────────────────
// Suppress internal Firestore WebChannel assertion crashes (e.g. ID: ca9) from triggering Next.js error overlay
if (typeof window !== "undefined") {
  const origConsoleError = console.error;
  console.error = function (...args: any[]) {
    try {
      const msg = args.map((a) => (typeof a === "object" && a !== null ? (a.message || JSON.stringify(a)) : String(a))).join(" ");
      if (
        (msg.includes("@firebase/firestore") || msg.includes("FirebaseError") || msg.includes("firestore")) &&
        (msg.includes("INTERNAL ASSERTION FAILED") || msg.includes("Missing or insufficient permissions") || msg.includes("permission-denied"))
      ) {
        console.warn("Firestore notice handled gracefully:", ...args);
        return;
      }
      if (msg.includes("Encountered two children with the same key")) {
        console.warn("React duplicate key notice handled gracefully:", ...args);
        return;
      }
    } catch {
      // fallback
    }
    origConsoleError.apply(console, args);
  };
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ── Firebase Storage (replaces Cloudinary for operator photo proofs) ───────────
const storage = getStorage(app);

// ── Secondary Firebase App (admin user creation – prevents admin logout) ───────
const SECONDARY_APP_NAME = "secondary-admin-auth";
const secondaryApp =
  getApps().find((a) => a.name === SECONDARY_APP_NAME) ??
  initializeApp(firebaseConfig, SECONDARY_APP_NAME);
const secondaryAuth = getAuth(secondaryApp);

export { app, auth, db, storage, secondaryAuth };

