import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD9SjSnP102Yuat4J_bk13fTSr-PGQ5SFA",
  authDomain: "gen-lang-client-0646579877.firebaseapp.com",
  projectId: "gen-lang-client-0646579877",
  storageBucket: "gen-lang-client-0646579877.firebasestorage.app",
  messagingSenderId: "797399702946",
  appId: "1:797399702946:web:d32c2683e4b2becc8a66fb"
};

export const FIRESTORE_DATABASE_ID = "ai-studio-android-a9dbde77-58b2-4ab7-9709-cff92fd62225";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

let firestoreDb: Firestore;
if (typeof window !== "undefined") {
  try {
    firestoreDb = initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      FIRESTORE_DATABASE_ID
    );
  } catch {
    firestoreDb = getFirestore(app, FIRESTORE_DATABASE_ID);
  }
} else {
  firestoreDb = getFirestore(app, FIRESTORE_DATABASE_ID);
}

export const db = firestoreDb;
export const storage = getStorage(app);
