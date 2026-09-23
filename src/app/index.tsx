import { router } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

export default function Index() {
  const { user, loading } = useAuth();
  const [checkingHouse, setCheckingHouse] = useState(false);

  useEffect(() => {
    const checkHouse = async () => {
      if (!user) {
        setCheckingHouse(false);
        return;
      }

      setCheckingHouse(true);

      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        const houseId = userDoc.data()?.houseId;

        if (houseId) {
          router.replace("/(tabs)/home");
        } else {
          router.replace("/house");
        }
      } catch (error) {
        console.error("CHECK HOUSE ERROR:", error);
        router.replace("/house");
      } finally {
        setCheckingHouse(false);
      }
    };

    if (!loading) {
      checkHouse();
    }
  }, [user, loading]);

  if (loading || checkingHouse) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>⌂</Text>
        </View>

        <Text style={styles.title}>HomeBase</Text>

        <Text style={styles.tagline}>
          Everything you need to{"\n"}run your home together.
        </Text>
      </View>

      <View style={styles.bottomSection}>
        <Pressable
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push("/sign-in")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push("/sign-up")}
        >
          <Text style={styles.secondaryButtonText}>
            Create an Account
          </Text>
        </Pressable>

        <Text style={styles.footer}>
          Your home. Your people. One place.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F5",
    paddingHorizontal: 28,
    paddingTop: 100,
    paddingBottom: 42,
    justifyContent: "space-between",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7F5",
  },

  topSection: {
    alignItems: "center",
  },

  logoCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },

  logoIcon: {
    color: "#fff",
    fontSize: 42,
    fontWeight: "300",
    marginTop: -5,
  },

  title: {
    fontSize: 42,
    fontWeight: "800",
    color: "#111",
    letterSpacing: -1.5,
    marginBottom: 12,
  },

  tagline: {
    fontSize: 19,
    lineHeight: 28,
    color: "#666",
    textAlign: "center",
  },

  bottomSection: {
    width: "100%",
  },

  primaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  primaryButtonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "700",
  },

  secondaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#DDD",
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: "#111",
    fontSize: 17,
    fontWeight: "700",
  },

  buttonPressed: {
    opacity: 0.7,
  },

  footer: {
    textAlign: "center",
    color: "#999",
    fontSize: 13,
    marginTop: 24,
  },
});