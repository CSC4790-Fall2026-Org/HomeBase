import { router } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { useEffect } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

export default function Index() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) {
      return;
    }

    // Not signed in
    if (!user) {
      router.replace("/sign-in");
      return;
    }

    const checkHouse = async () => {
      try {
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        // User document doesn't exist
        if (!userSnapshot.exists()) {
          router.replace("/house");
          return;
        }

        const userData = userSnapshot.data();

        // User doesn't belong to a house yet
        if (!userData.houseId) {
          router.replace("/house");
          return;
        }

       