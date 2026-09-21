import { useAuth } from "@/context/AuthContext";
import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

export default function LandingScreen() {
  const { user, loading } = useAuth();

  // Already signed in? Skip the landing screen and go straight to the dashboard.
  useEffect(() => {
    if (!loading && user) {
      router.replace("/home");
    }
  }, [loading, user]);

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator />
      </View>
    );
  }

  // If signed in, we're mid-redirect — render nothing to avoid a flash of this screen.
  if (user) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>HomeBase 🏠</Text>
      <Text style={styles.subtitle}>Your shared roommate space</Text>

      <View style={styles.authBox}>
        <Text>Not signed in</Text>
        <Pressable style={styles.button} onPress={() => router.push("/sign-in")}>
          <Text style={styles.buttonText}>Sign In</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24 },
  title: { fontSize: 30, fontWeight: "bold", marginBottom: 10 },
  subtitle: { fontSize: 17, marginBottom: 30 },
  authBox: { marginBottom: 24, gap: 8 },
  button: { backgroundColor: "#000", padding: 12, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "bold" },
});