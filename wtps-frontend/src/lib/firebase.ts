import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyArVeuVol6FRUx7xtVLOFMOc8PJX3Bs3T0",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "wtps-system.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "wtps-system",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "wtps-system.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "88366482614",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:88366482614:web:e13b21868d4d89ed0b1217",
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

