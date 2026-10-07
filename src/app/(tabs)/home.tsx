import { router } from "expo-router";
import { signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { auth, db } from "@/services/firebase";

type HouseData = {
  name?: string;
  inviteCode?: string;
  createdBy?: string;
};

type Member = {
  id: string;
  userId?: string;
  name?: string;
  email?: string;
};

export default function HomeScreen() {
  const { user } = useAuth();

  const [house, setHouse] = useState<HouseData | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let unsubscribeMembers: (() => void) | null = null;

    const loadHouse = async () => {
      try {
        // Get the user's profile
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
          console.log("No user profile found.");
          setLoading(false);
          return;
        }

        const userData = userSnapshot.data();
        const houseId = userData.houseId;

        if (!houseId) {
          console.log("User does not have a house.");
          setLoading(false);
          return;
        }

        // Get house information
        const houseRef = doc(db, "houses", houseId);
        const houseSnapshot = await getDoc(houseRef);

        if (houseSnapshot.exists()) {
          setHouse(houseSnapshot.data() as HouseData);
        }

        // Listen for house members in real time
        const membersRef = collection(
          db,
          "houses",
          houseId,
          "members"
        );

        unsubscribeMembers = onSnapshot(
          membersRef,
          (snapshot) => {
            const memberList: Member[] = snapshot.docs.map(
              (memberDoc) => ({
                id: memberDoc.id,
                ...memberDoc.data(),
              })
            );

            setMembers(memberList);
            setLoading(false);
          },
          (error) => {
            console.error(
              "Error loading members:",
              error
            );
            setLoading(false);
          }
        );
      } catch (error) {
        console.error("Error loading house:", error);
        setLoading(false);
      }
    };

    loadHouse();

    return () => {
      if (unsubscribeMembers) {
        unsubscribeMembers();
      }
    };
  }, [user]);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.replace("/sign-in");
    } catch (error) {
      console.error("Sign out error:", error);

      Alert.alert(
        "Error",
        "We couldn't sign you out. Please try again."
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const firstName =
    user?.displayName?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "there";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            Hi, {firstName}
          </Text>

          <Text style={styles.headerSubtitle}>
            Welcome back to HomeBase
          </Text>
        </View>

        <Pressable
          style={styles.accountButton}
          onPress={handleSignOut}
        >
          <Text style={styles.accountButtonText}>
            Sign out
          </Text>
        </Pressable>
      </View>

      {/* House Card */}
      <View style={styles.houseCard}>
        <Text style={styles.smallLabel}>YOUR HOUSE</Text>

        <Text style={styles.houseName}>
          {house?.name || "Your House"}
        </Text>

        <Text style={styles.memberCount}>
          {members.length}{" "}
          {members.length === 1 ? "member" : "members"}
        </Text>
      </View>

      {/* Invite Code */}
      <View style={styles.inviteCard}>
        <View style={styles.inviteHeader}>
          <View>
            <Text style={styles.inviteLabel}>
              HOUSE INVITE CODE
            </Text>

            <Text style={styles.inviteDescription}>
              Share this code with someone you want to
              invite to your house.
            </Text>
          </View>
        </View>

        <View style={styles.codeBox}>
          <Text style={styles.codeText}>
            {house?.inviteCode || "------"}
          </Text>
        </View>
      </View>

      {/* Members */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          House Members
        </Text>

        {members.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              No members yet
            </Text>

            <Text style={styles.emptyText}>
              Share your invite code to add someone to
              your house.
            </Text>
          </View>
        ) : (
          members.map((member) => (
            <View
              key={member.id}
              style={styles.memberCard}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(member.name || "?")
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              </View>

              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>
                  {member.name || "House member"}
                </Text>

                <Text style={styles.memberEmail}>
                  {member.email || ""}
                </Text>
              </View>

              {member.userId === user?.uid && (
                <Text style={styles.youText}>
                  You
                </Text>
              )}
            </View>
          ))
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Quick Actions
        </Text>

        <View style={styles.actionGrid}>
          <Pressable
            style={styles.actionCard}
            onPress={() => router.push("/calendar")}
          >
            <Text style={styles.actionEmoji}>
              📅
            </Text>

            <Text style={styles.actionTitle}>
              Calendar
            </Text>

            <Text style={styles.actionSubtitle}>
              See what's coming up
            </Text>
          </Pressable>

          <Pressable
            style={styles.actionCard}
            onPress={() => router.push("/groceries")}
          >
            <Text style={styles.actionEmoji}>
              🛒
            </Text>

            <Text style={styles.actionTitle}>
              Groceries
            </Text>

            <Text style={styles.actionSubtitle}>
              Manage your list
            </Text>
          </Pressable>

          <Pressable
            style={styles.actionCard}
            onPress={() => router.push("/notes")}
          >
            <Text style={styles.actionEmoji}>
              📝
            </Text>

            <Text style={styles.actionTitle}>
              Notes
            </Text>

            <Text style={styles.actionSubtitle}>
              House notes
            </Text>
          </Pressable>

          <Pressable
            style={styles.actionCard}
            onPress={() => router.push("/groupchat")}
          >
            <Text style={styles.actionEmoji}>
              💬
            </Text>

            <Text style={styles.actionTitle}>
              Group Chat
            </Text>

            <Text style={styles.actionSubtitle}>
              Chat with your housemates
            </Text>
          </Pressable>

                    <Pressable
            style={styles.actionCard}
            onPress={() => router.push("/chores")}
          > 
            <Text style={styles.actionEmoji}>
              🧹
            </Text>

            <Text style={styles.actionTitle}>
              Chores
            </Text>

            <Text style={styles.actionSubtitle}>
              Keep track of housework
            </Text>
          </Pressable>

          <Pressable
             style={styles.actionCard}
             onPress={() => router.push("/expenses")}
          >
             <Text style={styles.actionEmoji}>
             💵
             </Text>

             <Text style={styles.actionTitle}>
                Expense Tracking
             </Text>

             <Text style={styles.actionSubtitle}>
                Log shared expenses
             </Text>
          </Pressable>

        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F5",
  },

  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7F5",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  greeting: {
    fontSize: 30,
    fontWeight: "700",
    color: "#111",
  },

  headerSubtitle: {
    marginTop: 4,
    fontSize: 15,
    color: "#777",
  },

  accountButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#EDEDE9",
  },

  accountButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#555",
  },

  houseCard: {
    backgroundColor: "#111",
    borderRadius: 22,
    padding: 24,
    marginBottom: 16,
  },

  smallLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "#BDBDBD",
    marginBottom: 8,
  },

  houseName: {
    fontSize: 30,
    fontWeight: "700",
    color: "#fff",
  },

  memberCount: {
    marginTop: 8,
    fontSize: 15,
    color: "#CFCFCF",
  },

  inviteCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    marginBottom: 28,
  },

  inviteHeader: {
    marginBottom: 16,
  },

  inviteLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: "#777",
    marginBottom: 7,
  },

  inviteDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: "#666",
  },

  codeBox: {
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    backgroundColor: "#FAFAFA",
  },

  codeText: {
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: 5,
    color: "#111",
  },

  section: {
    marginBottom: 28,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: "#111",
    marginBottom: 14,
  },

  memberCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E9E9E5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  avatarText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#444",
  },

  memberInfo: {
    flex: 1,
  },

  memberName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111",
  },

  memberEmail: {
    marginTop: 3,
    fontSize: 13,
    color: "#888",
  },

  youText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#777",
  },

  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
    marginBottom: 5,
  },

  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#777",
  },

  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  actionCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
  },

  actionEmoji: {
    fontSize: 25,
    marginBottom: 12,
  },

  actionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
  },

  actionSubtitle: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: "#888",
  },
});