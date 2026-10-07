import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDXp9vwga9lKxLURONxQd4DdD0NhTTQW2Q",
  authDomain: "homebase-892a0.firebaseapp.com",
  projectId: "homebase-892a0",
  storageBucket: "homebase-892a0.firebasestorage.app",
  messagingSenderId: "287926929714",
  appId: "1:287926929714:web:8434280a52e369c3faaf2b",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);