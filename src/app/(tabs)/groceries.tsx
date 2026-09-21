import React, { useState } from "react";
import {
    SafeAreaView,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

type GroceryItem = {
    id: string;
    name: string;
    quantity: string;
    completed: boolean;
};

type Category = string;

export default function GroceryScreen() {
    // Category tabs — populate from the household's configured list categories
    const [categories, setCategories] = useState<Category[]>([
        "Groceries",
        "Other",
    ]);
    const [activeTab, setActiveTab] = useState<Category>(categories[0]);

    const [newItem, setNewItem] = useState("");
    const [newQuantity, setNewQuantity] = useState("");

    // Shopping list — populate from the household's shared list data, no seed items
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
                    <View style={styles.headerLeft}>
                        <TouchableOpacity
                            style={styles.backButton}
                            onPress={() => router.back()}
                        >
                            <Ionicons name="chevron-back" size={25} color="#214F86" />
                        </TouchableOpacity>

                        <Text style={styles.title}>Shopping List</Text>
                    </View>

                    <TouchableOpacity
                        style={styles.headerAddButton}
                        onPress={addItem}
                    >
                        <Ionicons name="add" size={27} color="#214F86" />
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
                                    activeTab === category && styles.activeTabText,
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
                            <Ionicons name="cart-outline" size={30} color="#2465B1" />
                        </View>
                        <Text style={styles.emptyTitle}>No items yet</Text>
                        <Text style={styles.emptySubtitle}>
                            Add something below to get your list started.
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
                                        item.completed && styles.checkboxCompleted,
                                    ]}
                                    onPress={() => toggleItem(item.id)}
                                >
                                    {item.completed && (
                                        <Ionicons name="checkmark" size={17} color="#FFFFFF" />
                                    )}
                                </TouchableOpacity>

                                {/* Item Name */}
                                <View style={styles.itemInfo}>
                                    <Text
                                        style={[
                                            styles.itemName,
                                            item.completed && styles.completedText,
                                        ]}
                                    >
                                        {item.name}
                                    </Text>
                                </View>

                                {/* Quantity */}
                                <Text
                                    style={[
                                        styles.quantity,
                                        item.completed && styles.completedQuantity,
                                    ]}
                                >
                                    {item.quantity}
                                </Text>

                                {/* Cart Icon */}
                                <TouchableOpacity
                                    style={styles.cartButton}
                                    onPress={() => toggleItem(item.id)}
                                >
                                    <Ionicons
                                        name="cart-outline"
                                        size={20}
                                        color={item.completed ? "#4C956C" : "#7A8DA3"}
                                    />
                                </TouchableOpacity>

                                {/* Delete */}
                                <TouchableOpacity
                                    onPress={() => deleteItem(item.id)}
                                    style={styles.deleteButton}
                                >
                                    <Ionicons
                                        name="ellipsis-horizontal"
                                        size={20}
                                        color="#A0AAB5"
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
                            placeholderTextColor="#8B9AAA"
                            value={newItem}
                            onChangeText={setNewItem}
                            style={styles.textInput}
                            onSubmitEditing={addItem}
                        />

                        <TextInput
                            placeholder="Qty"
                            placeholderTextColor="#8B9AAA"
                            value={newQuantity}
                            onChangeText={setNewQuantity}
                            style={styles.quantityInput}
                        />
                    </View>

                    <TouchableOpacity style={styles.addCircle} onPress={addItem}>
                        <Ionicons name="add" size={25} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: "#F8FBFF",
    },

    container: {
        flex: 1,
        backgroundColor: "#F8FBFF",
    },

    /* HEADER */

    header: {
        height: 65,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 18,
        backgroundColor: "#F8FBFF",
    },

    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
    },

    backButton: {
        marginRight: 8,
    },

    title: {
        fontSize: 20,
        fontWeight: "700",
        color: "#173E70",
    },

    headerAddButton: {
        padding: 5,
    },

    /* TABS */

    tabsContainer: {
        flexDirection: "row",
        backgroundColor: "#FFFFFF",
        marginHorizontal: 18,
        marginTop: 4,
        marginBottom: 4,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#E5ECF4",
        padding: 3,

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.06,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
    },

    tab: {
        flex: 1,
        height: 38,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 13,
    },

    activeTab: {
        backgroundColor: "#2465B1",
    },

    tabText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#375879",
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
        paddingBottom: 80,
    },

    emptyIconContainer: {
        width: 60,
        height: 60,
        borderRadius: 18,
        backgroundColor: "#E8F2FF",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },

    emptyTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#234B73",
        marginBottom: 4,
    },

    emptySubtitle: {
        fontSize: 13,
        color: "#71839A",
        textAlign: "center",
    },

    /* LIST */

    list: {
        paddingHorizontal: 18,
        paddingTop: 8,
        paddingBottom: 100,
    },

    groceryRow: {
        height: 57,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        marginBottom: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: "#E5ECF4",

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
    },

    /* CHECKBOX */

    checkbox: {
        width: 23,
        height: 23,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: "#AFC1D4",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 13,
    },

    checkboxCompleted: {
        backgroundColor: "#4C956C",
        borderColor: "#4C956C",
    },

    /* ITEM */

    itemInfo: {
        flex: 1,
    },

    itemName: {
        fontSize: 15,
        fontWeight: "500",
        color: "#2D5276",
    },

    completedText: {
        color: "#4C956C",
        fontWeight: "600",
    },

    quantity: {
        fontSize: 13,
        color: "#7A8DA3",
        marginRight: 12,
    },

    completedQuantity: {
        color: "#789B88",
    },

    cartButton: {
        width: 30,
        alignItems: "center",
    },

    deleteButton: {
        width: 28,
        alignItems: "center",
    },

    /* ADD ITEM */

    addItemContainer: {
        position: "absolute",
        bottom: 15,
        left: 18,
        right: 18,
        flexDirection: "row",
        alignItems: "center",
    },

    addItemInput: {
        flex: 1,
        height: 50,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        borderRadius: 25,
        paddingLeft: 18,
        paddingRight: 8,
        borderWidth: 1,
        borderColor: "#E5ECF4",

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.06,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
    },

    textInput: {
        flex: 1,
        fontSize: 14,
        color: "#2D5276",
    },

    quantityInput: {
        width: 45,
        fontSize: 13,
        color: "#2D5276",
        textAlign: "center",
    },

    addCircle: {
        width: 43,
        height: 43,
        borderRadius: 22,
        backgroundColor: "#2465B1",
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 8,

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
    },
});