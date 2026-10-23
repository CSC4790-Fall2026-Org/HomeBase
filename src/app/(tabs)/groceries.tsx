import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type GroceryItem = {
  id: string;
  name: string;
  category: "Groceries" | "Other";
  completed: boolean;
  createdAt: number;
};

const categories = ["Groceries", "Other"] as const;

// Theme tokens matched to the Expenses / Chores / Notes screens
const COLORS = {
  background: "#FFFBF7",
  card: "#FFFFFF",
  title: "#4A4458",
  subtitle: "#8A8398",
  muted: "#8A8398",
  lavender: "#E3D9FF",
  lavenderText: "#4A4458",
  accent: "#8A8398",
  skyBlue: "#D6ECFF",
  skyBlueText: "#4A4458",
  badgeBg: "#FFD9E8",
  badgeText: "#4A4458",
  chip: "#F3F1F7",
  mint: "#D4F5E0",
  border: "#EEE9F5",
};

export default function GroceriesScreen() {
  const { user } = useAuth();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [newItem, setNewItem] = useState("");
  const [selectedCategory, setSelectedCategory] =
      useState<(typeof categories)[number]>("Groceries");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  // Get the user's house
  useEffect(() => {
    const loadHouse = async () => {
      if (!user) {
        setHouseId(null);
        setLoading(false);
        return;
      }

      try {
        const userSnapshot = await getDoc(doc(db, "users", user.uid));
        const userData = userSnapshot.data();

        setHouseId(userData?.houseId ?? null);
      } catch (error) {
        console.error("LOAD HOUSE ERROR:", error);
        Alert.alert("Error", "Could not load your house.");
      } finally {
        setLoading(false);
      }
    };

    loadHouse();
  }, [user]);

  // Listen for shared grocery changes in real time
  useEffect(() => {
    if (!houseId) {
      setItems([]);
      return;
    }

    const groceriesRef = collection(db, "houses", houseId, "groceries");

    const groceriesQuery = query(groceriesRef, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
        groceriesQuery,
        (snapshot) => {
          const groceryItems: GroceryItem[] = snapshot.docs.map((item) => {
            const data = item.data();

            return {
              id: item.id,
              name: data.name ?? "",
              category: data.category ?? "Groceries",
              completed: data.completed ?? false,
              createdAt: data.createdAt ?? 0,
            };
          });

          setItems(groceryItems);
        },
        (error) => {
          console.error("GROCERIES LISTENER ERROR:", error);
          Alert.alert("Error", "Could not load the shared grocery list.");
        }
    );

    return unsubscribe;
  }, [houseId]);

  const addItem = async () => {
    const trimmedItem = newItem.trim();

    if (!trimmedItem) {
      return;
    }

    if (!houseId || !user) {
      Alert.alert(
          "No house",
          "You need to be part of a house before adding groceries."
      );
      return;
    }

    setAdding(true);

    try {
      await addDoc(collection(db, "houses", houseId, "groceries"), {
        name: trimmedItem,
        category: selectedCategory,
        completed: false,
        createdAt: Date.now(),
        createdBy: user.uid,
      });

      setNewItem("");
    } catch (error) {
      console.error("ADD GROCERY ERROR:", error);
      Alert.alert("Error", "Could not add this item to the shared grocery list.");
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (item: GroceryItem) => {
    if (!houseId) return;

    try {
      await updateDoc(doc(db, "houses", houseId, "groceries", item.id), {
        completed: !item.completed,
      });
    } catch (error) {
      console.error("TOGGLE GROCERY ERROR:", error);
      Alert.alert("Error", "Could not update this item.");
    }
  };

  const deleteItem = async (item: GroceryItem) => {
    if (!houseId) return;

    try {
      await deleteDoc(doc(db, "houses", houseId, "groceries", item.id));
    } catch (error) {
      console.error("DELETE GROCERY ERROR:", error);
      Alert.alert("Error", "Could not delete this item.");
    }
  };

  const confirmDelete = (item: GroceryItem) => {
    Alert.alert(
        "Delete item?",
        `Remove "${item.name}" from the shared grocery list?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => deleteItem(item),
          },
        ]
    );
  };

  const groceryItems = items.filter((item) => item.category === "Groceries");
  const otherItems = items.filter((item) => item.category === "Other");

  const renderItem = (item: GroceryItem) => (
      <View key={item.id} style={styles.itemCard}>
        <Pressable style={styles.itemMain} onPress={() => toggleItem(item)}>
          <View
              style={[styles.checkbox, item.completed && styles.checkboxCompleted]}
          >
            {item.completed && (
                <Ionicons name="checkmark" size={18} color={COLORS.mintText} />
            )}
          </View>

          <Text
              style={[styles.itemText, item.completed && styles.itemTextCompleted]}
          >
            {item.name}
          </Text>
        </Pressable>

        <Pressable
            style={styles.deleteButton}
            onPress={() => confirmDelete(item)}
            hitSlop={8}
        >
          <Ionicons name="trash-outline" size={20} color={COLORS.muted} />
        </Pressable>
      </View>
  );

  const renderSection = (title: string, sectionItems: GroceryItem[]) => {
    if (sectionItems.length === 0) {
      return null;
    }

    return (
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{sectionItems.length}</Text>
            </View>
          </View>

          {sectionItems.map(renderItem)}
        </View>
    );
  };

  if (loading) {
    return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.accent} />
          </View>
        </SafeAreaView>
    );
  }

  if (!user) {
    return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>Sign in to use Groceries</Text>
            <Text style={styles.emptyText}>
              Your shared grocery list will appear here.
            </Text>
          </View>
        </SafeAreaView>
    );
  }

  if (!houseId) {
    return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No house yet</Text>
            <Text style={styles.emptyText}>
              Join or create a house to start a shared grocery list.
            </Text>

            <Pressable
                style={({ pressed }) => [
                  styles.houseButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push("/house")}
            >
              <Text style={styles.houseButtonText}>Set Up Your House</Text>
            </Pressable>
          </View>
        </SafeAreaView>
    );
  }

  return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Groceries</Text>
            <Text style={styles.subtitle}>Shared with everyone in your house</Text>
          </View>

          <View style={styles.inputCard}>
            <TextInput
                style={styles.input}
                placeholder="Add an item..."
                placeholderTextColor={COLORS.muted}
                value={newItem}
                onChangeText={setNewItem}
                onSubmitEditing={addItem}
                returnKeyType="done"
            />

            <Pressable
                style={({ pressed }) => [
                  styles.addButton,
                  (adding || pressed) && styles.addButtonDisabled,
                ]}
                onPress={addItem}
                disabled={adding}
            >
              {adding ? (
                  <ActivityIndicator size="small" color={COLORS.lavenderText} />
              ) : (
                  <Ionicons name="add" size={26} color={COLORS.lavenderText} />
              )}
            </Pressable>
          </View>

          <View style={styles.categoryRow}>
            {categories.map((category) => {
              const selected = selectedCategory === category;

              return (
                  <Pressable
                      key={category}
                      style={[
                        styles.categoryButton,
                        selected && styles.categoryButtonSelected,
                      ]}
                      onPress={() => setSelectedCategory(category)}
                  >
                    <Text
                        style={[
                          styles.categoryText,
                          selected && styles.categoryTextSelected,
                        ]}
                    >
                      {category}
                    </Text>
                  </Pressable>
              );
            })}
          </View>

          <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
          >
            {items.length === 0 ? (
                <View style={styles.emptyList}>
                  <Text style={styles.emptyTitle}>Your list is empty</Text>

                  <Text style={styles.emptyText}>
                    Add something above and everyone in your house will see it.
                  </Text>
                </View>
            ) : (
                <>
                  {renderSection("Groceries", groceryItems)}
                  {renderSection("Other", otherItems)}
                </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  // HEADER
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: COLORS.title,
  },

  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.subtitle,
  },

  // ADD ITEM
  inputCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    padding: 8,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  input: {
    flex: 1,
    height: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.title,
  },

  addButton: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonDisabled: {
    opacity: 0.6,
  },

  // CATEGORY CHIPS
  categoryRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 10,
  },

  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: COLORS.chip,
    borderColor: "#E3E0EA",
  },

  categoryButtonSelected: {
    backgroundColor: COLORS.badgeBg,
    borderColor: COLORS.badgeBg,
  },

  categoryText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.title,
  },

  categoryTextSelected: {
    color: COLORS.title,
    fontWeight: "600",
  },

  // LIST
  list: {
    flex: 1,
  },

  listContent: {
    padding: 20,
    paddingTop: 28,
    paddingBottom: 140, // clears the floating settings button
  },

  section: {
    marginBottom: 12,
  },

  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
  },

  badge: {
    minWidth: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: COLORS.badgeBg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginLeft: 9,
  },

  badgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.badgeText,
  },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
  },

  itemMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#E3E0EA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  checkboxCompleted: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.mint,
  },

  itemText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.title,
  },

  itemTextCompleted: {
    color: COLORS.muted,
    fontWeight: "500",
    textDecorationLine: "line-through",
  },

  deleteButton: {
    padding: 6,
    marginLeft: 8,
  },

  pressed: {
    opacity: 0.75,
  },

  // EMPTY STATES
  emptyList: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 30,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.title,
    textAlign: "center",
    marginBottom: 8,
  },

  emptyText: {
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.subtitle,
    textAlign: "center",
  },

  houseButton: {
    marginTop: 22,
    backgroundColor: COLORS.lavender,
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 15,
  },

  houseButtonText: {
    color: COLORS.lavenderText,
    fontSize: 15,
    fontWeight: "700",
  },
});