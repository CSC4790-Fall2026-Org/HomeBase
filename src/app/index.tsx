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

const COLORS = {
  background: "#FFFBF7",
  card: "#FFFFFF",
  title: "#4A4458",
  subtitle: "#8A8398",
  lavender: "#E3D9FF",
  skyBlue: "#D6ECFF",
  border: "#EEE9F5",
};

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
        <View style={styles.loadingLogo}>
          <Text style={styles.loadingLogoIcon}>⌂</Text>
        </View>
        <ActivityIndicator size="small" color={COLORS.title} />
        <Text style={styles.loadingText}>Getting HomeBase ready...</Text>
      </View>
    );
  }

  if (user) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.loadingLogo}>
          <Text style={styles.loadingLogoIcon}>⌂</Text>
        </View>
        <ActivityIndicator size="small" color={COLORS.title} />
        <Text style={styles.loadingText}>Finding your home...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>⌂</Text>
        </View>

        <Text style={styles.eyebrow}>WELCOME TO</Text>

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

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 28,
    paddingTop: 50,
    paddingBottom: 30,
    justifyContent: "space-evenly",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    padding: 24,
  },

  loadingLogo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  loadingLogoIcon: {
    color: COLORS.title,
    fontSize: 38,
    fontWeight: "400",
    marginTop: -4,
  },

  loadingText: {
    color: COLORS.subtitle,
    fontSize: 14,
    marginTop: 12,
  },

  topSection: {
    alignItems: "center",
  },

  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 28,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  logoIcon: {
    color: COLORS.title,
    fontSize: 56,
    fontWeight: "400",
    marginTop: -5,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 3,
    color: COLORS.subtitle,
    marginBottom: 8,
  },

  title: {
    fontSize: 42,
    fontWeight: "800",
    color: COLORS.title,
    letterSpacing: -1.5,
    marginBottom: 14,
  },

  tagline: {
    fontSize: 18,
    lineHeight: 28,
    color: COLORS.subtitle,
    textAlign: "center",
  },

  decorativeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 28,
  },

  decorativeDotLavender: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.lavender,
  },

  decorativeDotBlue: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.skyBlue,
  },

  decorativeDotPink: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FFD9E8",
  },

  bottomSection: {
    width: "100%",
  },

  welcomeText: {
    fontSize: 14,
    color: COLORS.subtitle,
    textAlign: "center",
    marginBottom: 20,
  },

  primaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  primaryButtonText: {
    color: COLORS.title,
    fontSize: 16,
    fontWeight: "700",
  },

  secondaryButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.skyBlue,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: COLORS.title,
    fontSize: 16,
    fontWeight: "700",
  },

  buttonPressed: {
    opacity: 0.75,
  },

  footer: {
    textAlign: "center",
    color: COLORS.subtitle,
    fontSize: 12,
    marginTop: 24,
  },
});