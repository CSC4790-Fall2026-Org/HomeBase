import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDXp9vwga9lKxLURONxQd4DdD0NhTTQW2Q",
  authDomain: "homebase-892a0.firebaseapp.com",
  projectId: "homebase-892a0",
  storageBucket: "homebase-892a0.firebasestorage.app",
  messagingSenderId: "287926929714",
  appId: "1:287926929714:web:8434280a52e369c3faaf2b",
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);
