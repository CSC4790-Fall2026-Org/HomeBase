import { StyleSheet, Text, View, Pressable } from "react-native";
import { Link } from "expo-router";

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>HomeBase 🏠</Text>

      <Text style={styles.subtitle}>
        Your shared roommate space
        Mariah push check
      </Text>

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
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    marginBottom: 10,
  },

  subtitle: {
    fontSize: 17,
    marginBottom: 30,
  },

  card: {
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    gap: 12,
  },

  cardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 5,
  },

  item: {
    paddingVertical: 8,
  },
});