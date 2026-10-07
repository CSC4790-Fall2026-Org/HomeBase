import { Stack } from "expo-router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type Member = {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
};

type OwedShare = {
  userId: string;
  name: string;
};

type Expense = {
  id: string;
  description: string;
  amount: number;
  perPersonShare: number;
  paidBy?: string;
  paidByName?: string;
  owedBy?: OwedShare[];
  createdAt?: any;
};

export default function ExpensesScreen() {
  const { user } = useAuth();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<"main" | "add">("main");

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const currentUserName =
    user?.displayName || user?.email?.split("@")[0] || "House member";

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadUser = async () => {
      try {
        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        if (!snapshot.exists()) {
          setLoading(false);
          return;
        }

        const data = snapshot.data();

        if (data.houseId) {
          setHouseId(data.houseId);
        } else {
          setLoading(false);
        }
      } catch (error) {
        console.error("Error loading user:", error);
        setLoading(false);
      }
    };

    loadUser();
  }, [user]);

  useEffect(() => {
    if (!houseId) return;

    const membersRef = collection(db, "houses", houseId, "members");

    const unsubscribe = onSnapshot(
      membersRef,
      (snapshot) => {
        const memberList: Member[] = snapshot.docs.map((memberDoc) => ({
          id: memberDoc.id,
          ...memberDoc.data(),
        }));

        setMembers(memberList);
      },
      (error) => {
        console.error("Error loading members:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  useEffect(() => {
    if (!houseId) return;

    const expensesRef = collection(db, "houses", houseId, "expenses");

    const unsubscribe = onSnapshot(
      expensesRef,
      (snapshot) => {
        const expenseList: Expense[] = snapshot.docs.map((expenseDoc) => ({
          id: expenseDoc.id,
          ...expenseDoc.data(),
        })) as Expense[];

        expenseList.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() || 0;
          const bTime = b.createdAt?.toMillis?.() || 0;
          return bTime - aTime;
        });

        setExpenses(expenseList);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading expenses:", error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [houseId]);

  // Only members other than the current user are relevant for "who owes who"
  const otherMembers = useMemo(
    () => members.filter((m) => (m.userId || m.id) !== user?.uid),
    [members, user]
  );

  // Balance is always computed between the current user and one other member —
  // never aggregated or shown between two other roommates.
  const balances = useMemo(() => {
    const result: Record<string, number> = {};

    otherMembers.forEach((member) => {
      result[member.userId || member.id] = 0;
    });

    expenses.forEach((expense) => {
      const share = expense.perPersonShare || 0;

      if (expense.paidBy === user?.uid) {
        expense.owedBy?.forEach((owed) => {
          if (result[owed.userId] !== undefined) {
            result[owed.userId] += share;
          }
        });
      } else if (expense.owedBy?.some((o) => o.userId === user?.uid)) {
        if (expense.paidBy && result[expense.paidBy] !== undefined) {
          result[expense.paidBy] -= share;
        }
      }
    });

    return result;
  }, [expenses, otherMembers, user]);

  const resetForm = () => {
    setDescription("");
    setAmount("");
    setSelectedMemberIds([]);
  };

  const toggleMember = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const addExpense = async () => {
    if (!user || !houseId) {
      Alert.alert("No house", "You need to be in a house before adding expenses.");
      return;
    }

    const trimmedDescription = description.trim();
    const parsedAmount = parseFloat(amount);

    if (!trimmedDescription) {
      Alert.alert("Missing info", "Add a short description for this expense.");
      return;
    }

    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert("Missing info", "Enter a valid amount.");
      return;
    }

    if (selectedMemberIds.length === 0) {
      Alert.alert("Missing info", "Select at least one roommate who owes you.");
      return;
    }

    try {
      setSaving(true);

      const owedBy: OwedShare[] = selectedMemberIds.map((id) => {
        const member = otherMembers.find((m) => (m.userId || m.id) === id);
        return {
          userId: id,
          name: member?.name || member?.email || "House member",
        };
      });

      const shareCount = owedBy.length + 1; // you + selected roommates
      const perPersonShare = parsedAmount / shareCount;

      await addDoc(collection(db, "houses", houseId, "expenses"), {
        description: trimmedDescription,
        amount: parsedAmount,
        perPersonShare,
        paidBy: user.uid,
        paidByName: currentUserName,
        owedBy,
        createdAt: serverTimestamp(),
      });

      resetForm();
      setScreen("main");
    } catch (error) {
      console.error("Error adding expense:", error);
      Alert.alert("Couldn't add expense", "Something went wrong saving this expense.");
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = (expense: Expense) => {
    if (!houseId) return;

    Alert.alert(
      "Delete expense?",
      `Remove "${expense.description}" from your expenses?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(doc(db, "houses", houseId, "expenses", expense.id));
            } catch (error) {
              console.error("Error deleting expense:", error);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading expenses...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === "add") {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <SafeAreaView style={styles.container}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.screenHeader}>
              <TouchableOpacity
                onPress={() => {
                  resetForm();
                  setScreen("main");
                }}
                activeOpacity={0.6}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <Text style={styles.screenTitle}>Add expense</Text>

              <View style={styles.headerSpacer} />
            </View>

            <Text style={styles.formLabel}>WHAT WAS IT FOR?</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Groceries, Wifi bill"
              placeholderTextColor="#999"
              style={styles.textInput}
            />

            <Text style={styles.formLabel}>TOTAL AMOUNT</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="$0.00"
              placeholderTextColor="#999"
              keyboardType="decimal-pad"
              style={styles.textInput}
            />

            <Text style={styles.formLabel}>WHO OWES YOU?</Text>
            <View style={styles.chipRow}>
              {otherMembers.map((member) => {
                const memberId = member.userId || member.id;
                const selected = selectedMemberIds.includes(memberId);
                return (
                  <TouchableOpacity
                    key={memberId}
                    onPress={() => toggleMember(memberId)}
                    activeOpacity={0.7}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {member.name || member.email || "House member"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {otherMembers.length === 0 && (
                <Text style={styles.helperText}>
                  No other roommates found in this house yet.
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={addExpense}
              disabled={saving}
              activeOpacity={0.7}
            >
              <Text style={styles.saveButtonText}>
                {saving ? "Saving..." : "Save Expense"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Expenses</Text>
              <Text style={styles.subtitle}>Who owes who, at a glance</Text>
            </View>

            <TouchableOpacity
              style={styles.addButton}
              onPress={() => {
                resetForm();
                setScreen("add");
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.addButtonPlus}>+</Text>
              <Text style={styles.addButtonText}>Add Expense</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Balances</Text>
          {otherMembers.length === 0 ? (
            <Text style={styles.sectionDescription}>
              No other roommates in this house yet.
            </Text>
          ) : (
            otherMembers.map((member) => {
              const memberId = member.userId || member.id;
              const balance = balances[memberId] || 0;
              const isOwedToYou = balance >= 0;

              return (
                <View key={memberId} style={styles.balanceCard}>
                  <Text style={styles.balanceName}>
                    {member.name || member.email || "House member"}
                  </Text>
                  <Text
                    style={[
                      styles.balanceAmount,
                      { color: isOwedToYou ? "#4CAF82" : "#E8738A" },
                    ]}
                  >
                    {balance === 0
                      ? "All settled"
                      : isOwedToYou
                      ? `owes you $${balance.toFixed(2)}`
                      : `you owe $${Math.abs(balance).toFixed(2)}`}
                  </Text>
                </View>
              );
            })
          )}

          <Text style={[styles.sectionTitle, { marginTop: 25 }]}>
            Recent expenses
          </Text>
          {expenses.length === 0 ? (
            <Text style={styles.sectionDescription}>
              No expenses yet — add one to get started!
            </Text>
          ) : (
            expenses.map((expense) => (
              <View key={expense.id} style={styles.expenseCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.expenseDesc}>{expense.description}</Text>
                  <Text style={styles.expenseMeta}>
                    ${expense.amount?.toFixed(2)} paid by{" "}
                    {expense.paidByName || "someone"} · split with{" "}
                    {expense.owedBy?.map((o) => o.name).join(", ")}
                  </Text>
                </View>
                {expense.paidBy === user?.uid && (
                  <TouchableOpacity onPress={() => deleteExpense(expense)}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFBF7" },
  content: { padding: 20, paddingBottom: 50 },

  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#8A8398" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  headerText: { flex: 1, paddingRight: 12 },
  title: { fontSize: 30, fontWeight: "700", color: "#4A4458" },
  subtitle: { marginTop: 4, color: "#8A8398", fontSize: 14 },

  addButton: {
    backgroundColor: "#E3D9FF",
    minWidth: 118,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonPlus: { color: "#4A4458", fontSize: 22, lineHeight: 23 },
  addButtonText: { color: "#4A4458", fontSize: 13, fontWeight: "700" },

  sectionTitle: { fontSize: 19, fontWeight: "700", color: "#4A4458", marginBottom: 10 },
  sectionDescription: { color: "#8A8398", fontSize: 13, lineHeight: 19, marginBottom: 12 },

  balanceCard: {
    backgroundColor: "#D6ECFF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  balanceName: { fontSize: 16, fontWeight: "600", color: "#4A4458" },
  balanceAmount: { fontSize: 14, fontWeight: "600" },

  expenseCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    alignItems: "center",
  },
  expenseDesc: { fontSize: 16, fontWeight: "700", color: "#4A4458" },
  expenseMeta: { fontSize: 13, color: "#8A8398", marginTop: 3 },
  deleteText: { color: "#E8738A", fontSize: 12, fontWeight: "600" },

  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  cancelText: { color: "#8A8398", fontSize: 15 },
  screenTitle: { fontSize: 17, fontWeight: "700", color: "#4A4458" },
  headerSpacer: { width: 50 },

  formLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#8A8398",
    marginTop: 18,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: "#4A4458",
    borderWidth: 1,
    borderColor: "#EEE9F5",
  },
  helperText: { color: "#8A8398", fontSize: 13 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: "#F3F1F7",
    borderColor: "#E3E0EA",
  },
  chipSelected: { backgroundColor: "#FFD9E8", borderColor: "#FFD9E8" },
  chipText: { fontSize: 14, fontWeight: "600", color: "#4A4458" },
  chipTextSelected: { color: "#4A4458" },

  saveButton: {
    backgroundColor: "#D4F5E0",
    borderRadius: 13,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 28,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: "#4A4458", fontWeight: "700", fontSize: 15 },
});