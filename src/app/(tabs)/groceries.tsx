import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
    FlatList,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

type GroceryItem = {
  id: string;
  name: string;
  quantity: string;
  completed: boolean;
};

type Category = string;

export default function GroceryScreen() {
  const [categories] = useState<Category[]>([
    "Groceries",
    "Other",
  ]);

  const [activeTab, setActiveTab] = useState<Category>(
    categories[0]
  );

  const [newItem, setNewItem] = useState("");
  const [newQuantity, setNewQuantity] = useState("");

  const [items, setItems] = useState<GroceryItem[]>([]);

  const toggleItem = (id: string) => {
    setItems(
      items.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  };

  const addItem = () => {
    if (newItem.trim() === "") return;

    const item: GroceryItem = {
      id: Date.now().toString(),
      name: newItem.trim(),
      quantity: newQuantity.trim() || "1",
      completed: false,
    };

    setItems([...items, item]);
    setNewItem("");
    setNewQuantity("");
  };

  const deleteItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Groceries</Text>
            <Text style={styles.subtitle}>
              Keep your household shopping list together.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerAddButton}
            onPress={addItem}
          >
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Category Tabs */}
        <View style={styles.tabsContainer}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[
                styles.tab,
                activeTab === category && styles.activeTab,
              ]}
              onPress={() => setActiveTab(category)}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === category &&
                    styles.activeTabText,
                ]}
              >
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Grocery List */}
        {items.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Text style={styles.emptyIcon}>🛒</Text>
            </View>

            <Text style={styles.emptyTitle}>
              No groceries yet
            </Text>

            <Text style={styles.emptySubtitle}>
              Add something below to get your household list
              started.
            </Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={styles.groceryRow}>
                {/* Checkbox */}
                <TouchableOpacity
                  style={[
                    styles.checkbox,
                    item.completed &&
                      styles.checkboxCompleted,
                  ]}
                  onPress={() => toggleItem(item.id)}
                >
                  {item.completed && (
                    <Ionicons
                      name="checkmark"
                      size={17}
                      color="#FFFFFF"
                    />
                  )}
                </TouchableOpacity>

                {/* Item */}
                <View style={styles.itemInfo}>
                  <Text
                    style={[
                      styles.itemName,
                      item.completed &&
                        styles.completedText,
                    ]}
                  >
                    {item.name}
                  </Text>
                </View>

                {/* Quantity */}
                <Text
                  style={[
                    styles.quantity,
                    item.completed &&
                      styles.completedQuantity,
                  ]}
                >
                  {item.quantity}
                </Text>

                {/* Delete */}
                <TouchableOpacity
                  onPress={() => deleteItem(item.id)}
                  style={styles.deleteButton}
                >
                  <Ionicons
                    name="trash-outline"
                    size={19}
                    color="#999"
                  />
                </TouchableOpacity>
              </View>
            )}
          />
        )}

        {/* Add Item Bar */}
        <View style={styles.addItemContainer}>
          <View style={styles.addItemInput}>
            <TextInput
              placeholder="Add item..."
              placeholderTextColor="#999"
              value={newItem}
              onChangeText={setNewItem}
              style={styles.textInput}
              onSubmitEditing={addItem}
            />

            <TextInput
              placeholder="Qty"
              placeholderTextColor="#999"
              value={newQuantity}
              onChangeText={setNewQuantity}
              style={styles.quantityInput}
            />
          </View>

          <TouchableOpacity
            style={styles.addCircle}
            onPress={addItem}
          >
            <Ionicons
              name="add"
              size={25}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      </View>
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
    backgroundColor: "#F7F7F5",
    paddingTop: 45,
  },

  /* HEADER */

  header: {
    paddingHorizontal: 24,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#111",
  },

  subtitle: {
    fontSize: 15,
    color: "#777",
    marginTop: 5,
    maxWidth: 280,
  },

  headerAddButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
  },

  /* CATEGORY TABS */

  tabsContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 24,
    marginBottom: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EAEAE7",
    padding: 4,
  },

  tab: {
    flex: 1,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },

  activeTab: {
    backgroundColor: "#111",
  },

  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#777",
  },

  activeTabText: {
    color: "#FFFFFF",
  },

  /* EMPTY STATE */

  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 90,
  },

  emptyIconContainer: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#EAEAE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  emptyIcon: {
    fontSize: 32,
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111",
    marginBottom: 8,
  },

  emptySubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: "#777",
    textAlign: "center",
    maxWidth: 300,
  },

  /* LIST */

  list: {
    paddingHorizontal: 24,
    paddingBottom: 110,
  },

  groceryRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#EAEAE7",
  },

  /* CHECKBOX */

  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#BDBDB8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  checkboxCompleted: {
    backgroundColor: "#111",
    borderColor: "#111",
  },

  /* ITEM */

  itemInfo: {
    flex: 1,
  },

  itemName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111",
  },

  completedText: {
    color: "#999",
    textDecorationLine: "line-through",
  },

  quantity: {
    fontSize: 14,
    color: "#777",
    marginRight: 14,
  },

  completedQuantity: {
    color: "#AAA",
  },

  deleteButton: {
    width: 30,
    alignItems: "center",
    justifyContent: "center",
  },

  /* ADD ITEM */

  addItemContainer: {
    position: "absolute",
    bottom: 15,
    left: 24,
    right: 24,
    flexDirection: "row",
    alignItems: "center",
  },

  addItemInput: {
    flex: 1,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    paddingLeft: 18,
    paddingRight: 8,
    borderWidth: 1,
    borderColor: "#EAEAE7",
  },

  textInput: {
    flex: 1,
    fontSize: 15,
    color: "#111",
  },

  quantityInput: {
    width: 45,
    fontSize: 14,
    color: "#111",
    textAlign: "center",
  },

  addCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});