import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD9SjSnP102Yuat4J_bk13fTSr-PGQ5SFA",
  authDomain: "gen-lang-client-0646579877.firebaseapp.com",
  projectId: "gen-lang-client-0646579877",
  storageBucket: "gen-lang-client-0646579877.firebasestorage.app",
  messagingSenderId: "797399702946",
  appId: "1:797399702946:web:d32c2683e4b2becc8a66fb"
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
