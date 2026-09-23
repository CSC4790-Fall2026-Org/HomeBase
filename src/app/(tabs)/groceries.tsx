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

    const groceriesRef = collection(
      db,
      "houses",
      houseId,
      "groceries"
    );

    const groceriesQuery = query(
      groceriesRef,
      orderBy("createdAt", "desc")
    );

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
        Alert.alert(
          "Error",
          "Could not load the shared grocery list."
        );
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
      await addDoc(
        collection(db, "houses", houseId, "groceries"),
        {
          name: trimmedItem,
          category: selectedCategory,
          completed: false,
          createdAt: Date.now(),
          createdBy: user.uid,
        }
      );

      setNewItem("");
    } catch (error) {
      console.error("ADD GROCERY ERROR:", error);
      Alert.alert(
        "Error",
        "Could not add this item to the shared grocery list."
      );
    } finally {
      setAdding(false);
    }
  };

  const toggleItem = async (item: GroceryItem) => {
    if (!houseId) return;

    try {
      await updateDoc(
        doc(db, "houses", houseId, "groceries", item.id),
        {
          completed: !item.completed,
        }
      );
    } catch (error) {
      console.error("TOGGLE GROCERY ERROR:", error);
      Alert.alert("Error", "Could not update this item.");
    }
  };

  const deleteItem = async (item: GroceryItem) => {
    if (!houseId) return;

    try {
      await deleteDoc(
        doc(db, "houses", houseId, "groceries", item.id)
      );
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
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteItem(item),
        },
      ]
    );
  };

  const groceryItems = items.filter(
    (item) => item.category === "Groceries"
  );

  const otherItems = items.filter(
    (item) => item.category === "Other"
  );

  const renderItem = (item: GroceryItem) => (
    <View key={item.id} style={styles.itemCard}>
      <Pressable
        style={styles.itemMain}
        onPress={() => toggleItem(item)}
      >
        <View
          style={[
            styles.checkbox,
            item.completed && styles.checkboxCompleted,
          ]}
        >
          {item.completed && (
            <Ionicons name="checkmark" size={16} color="#FFFFFF" />
          )}
        </View>

        <Text
          style={[
            styles.itemText,
            item.completed && styles.itemTextCompleted,
          ]}
        >
          {item.name}
        </Text>
      </Pressable>

      <Pressable
        style={styles.deleteButton}
        onPress={() => confirmDelete(item)}
        hitSlop={8}
      >
        <Ionicons name="trash-outline" size={20} color="#777777" />
      </Pressable>
    </View>
  );

  const renderSection = (
    title: string,
    sectionItems: GroceryItem[]
  ) => {
    if (sectionItems.length === 0) {
      return null;
    }

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>

        {sectionItems.map(renderItem)}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" />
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
            style={styles.houseButton}
            onPress={() => router.push("/house")}
          >
            <Text style={styles.houseButtonText}>
              Set Up Your House
            </Text>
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
          <View>
            <Text style={styles.title}>Groceries</Text>
            <Text style={styles.subtitle}>
              Shared with everyone in your house
            </Text>
          </View>
        </View>

        <View style={styles.inputCard}>
          <TextInput
            style={styles.input}
            placeholder="Add an item..."
            placeholderTextColor="#999999"
            value={newItem}
            onChangeText={setNewItem}
            onSubmitEditing={addItem}
            returnKeyType="done"
          />

          <Pressable
            style={[
              styles.addButton,
              adding && styles.addButtonDisabled,
            ]}
            onPress={addItem}
            disabled={adding}
          >
            {adding ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="add" size={24} color="#FFFFFF" />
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
        >
          {items.length === 0 ? (
            <View style={styles.emptyList}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="cart-outline"
                  size={32}
                  color="#111111"
                />
              </View>

              <Text style={styles.emptyTitle}>
                Your list is empty
              </Text>

              <Text style={styles.emptyText}>
                Add something above and everyone in your house will
                see it.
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
    backgroundColor: "#F7F7F5",
  },

  container: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
  },

  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#111111",
  },

  subtitle: {
    marginTop: 4,
    fontSize: 15,
    color: "#777777",
  },

  inputCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    padding: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E5E2",
  },

  input: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#111111",
  },

  addButton: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonDisabled: {
    opacity: 0.6,
  },

  categoryRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 10,
  },

  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#E9E9E6",
  },

  categoryButtonSelected: {
    backgroundColor: "#111111",
  },

  categoryText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555555",
  },

  categoryTextSelected: {
    color: "#FFFFFF",
  },

  list: {
    flex: 1,
  },

  listContent: {
    padding: 20,
    paddingBottom: 40,
  },

  section: {
    marginBottom: 22,
  },

  sectionTitle: {
    marginBottom: 10,
    fontSize: 17,
    fontWeight: "700",
    color: "#111111",
  },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 15,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: "#E5E5E2",
  },

  itemMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  checkbox: {
    width: 25,
    height: 25,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#BBBBB7",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  checkboxCompleted: {
    backgroundColor: "#111111",
    borderColor: "#111111",
  },

  itemText: {
    flex: 1,
    fontSize: 16,
    color: "#111111",
  },

  itemTextCompleted: {
    color: "#999999",
    textDecorationLine: "line-through",
  },

  deleteButton: {
    padding: 6,
    marginLeft: 8,
  },

  emptyList: {
    alignItems: "center",
    paddingTop: 70,
    paddingHorizontal: 30,
  },

  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: "#E9E9E6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111111",
    textAlign: "center",
    marginBottom: 8,
  },

  emptyText: {
    fontSize: 15,
    lineHeight: 22,
    color: "#777777",
    textAlign: "center",
  },

  houseButton: {
    marginTop: 20,
    backgroundColor: "#111111",
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
  },

  houseButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});