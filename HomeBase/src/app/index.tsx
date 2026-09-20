import { useAuth } from "@/context/AuthContext";
import { auth } from "@/services/firebase";
import { Link, router } from "expo-router";
import { signOut } from "firebase/auth";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function HomeScreen() {
  const { user, loading } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>HomeBase 🏠</Text>

      <Text style={styles.subtitle}>Your shared roommate space</Text>

      {!loading && (
        user ? (
          <View style={styles.authBox}>
            <Text>Signed in as {user.email}</Text>
            <Pressable style={styles.button} onPress={() => signOut(auth)}>
              <Text style={styles.buttonText}>Sign Out</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.authBox}>
            <Text>Not signed in</Text>
            <Pressable style={styles.button} onPress={() => router.push("/sign-in")}>
              <Text style={styles.buttonText}>Sign In</Text>
            </Pressable>
          </View>
        )
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Coming Soon</Text>

        <Link href="/calendar" asChild>
          <Pressable style={styles.item}>
            <Text>🗓️ Shared Calendar</Text>
          </Pressable>
        </Link>

        <Link href="/groceries" asChild>
          <Pressable style={styles.item}>
            <Text>🛒 Chores List</Text>
          </Pressable>
        </Link>

        <Link href="/notes" asChild>
          <Pressable style={styles.item}>
            <Text>📝 Shared Notes</Text>
          </Pressable>
        </Link>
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
  card: { padding: 20, borderRadius: 12, borderWidth: 1, borderColor: "#ddd", gap: 12 },
  cardTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 5 },
  item: { paddingVertical: 8 },
});