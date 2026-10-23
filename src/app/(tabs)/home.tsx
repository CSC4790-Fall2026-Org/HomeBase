import { router } from "expo-router";
import { signOut } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot } from "firebase/firestore";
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

// Theme tokens matched to the Expenses / Chores / Notes / Groceries screens
const COLORS = {
  background: "#FBF9F6",
  card: "#FFFFFF",
  title: "#14131A",
  subtitle: "#7D7B86",
  muted: "#A3A1AB",
  lavender: "#E3DAFC",
  lavenderText: "#2E2A44",
  accent: "#7566D9",
  skyBlue: "#D6EAFB",
  skyBlueText: "#1F4F7A",
  mint: "#DDF2E3",
  mintText: "#2F7D4F",
  badgeBg: "#F8D9E6",
  badgeText: "#A8416B",
  chip: "#EFECE7",
  peach: "#FDE6D2",
  butter: "#FBF0C9",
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
        const membersRef = collection(db, "houses", houseId, "members");

        unsubscribeMembers = onSnapshot(
            membersRef,
            (snapshot) => {
              const memberList: Member[] = snapshot.docs.map((memberDoc) => ({
                id: memberDoc.id,
                ...memberDoc.data(),
              }));

              setMembers(memberList);
              setLoading(false);
            },
            (error) => {
              console.error("Error loading members:", error);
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

      Alert.alert("Error", "We couldn't sign you out. Please try again.");
    }
  };

  if (loading) {
    return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.accent} />
        </View>
    );
  }

  const firstName =
      user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "there";

  const actions = [
    {
      emoji: "📅",
      title: "Calendar",
      subtitle: "See what's coming up",
      route: "/calendar",
      tint: COLORS.skyBlue,
    },
    {
      emoji: "🛒",
      title: "Groceries",
      subtitle: "Manage your list",
      route: "/groceries",
      tint: COLORS.mint,
    },
    {
      emoji: "📝",
      title: "Notes",
      subtitle: "House notes",
      route: "/notes",
      tint: COLORS.butter,
    },
    {
      emoji: "💬",
      title: "Group Chat",
      subtitle: "Chat with your housemates",
      route: "/groupchat",
      tint: COLORS.lavender,
    },
    {
      emoji: "🧹",
      title: "Chores",
      subtitle: "Keep track of housework",
      route: "/chores",
      tint: COLORS.badgeBg,
    },
    {
      emoji: "💵",
      title: "Expenses",
      subtitle: "Log shared expenses",
      route: "/expenses",
      tint: COLORS.peach,
    },
  ] as const;

  return (
      <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>Hi, {firstName}</Text>
            <Text style={styles.headerSubtitle}>Welcome back to HomeBase</Text>
          </View>

          <Pressable
              style={({ pressed }) => [
                styles.accountButton,
                pressed && styles.pressed,
              ]}
              onPress={handleSignOut}
          >
            <Text style={styles.accountButtonText}>Sign out</Text>
          </Pressable>
        </View>

        {/* House Card */}
        <View style={styles.houseCard}>
          <Text style={styles.smallLabel}>Your house</Text>

          <Text style={styles.houseName}>{house?.name || "Your House"}</Text>

          <Text style={styles.memberCount}>
            {members.length} {members.length === 1 ? "member" : "members"}
          </Text>
        </View>

        {/* Invite Code */}
        <View style={styles.inviteCard}>
          <Text style={styles.inviteLabel}>House invite code</Text>

          <Text style={styles.inviteDescription}>
            Share this code with someone you want to invite to your house.
          </Text>

          <View style={styles.codeBox}>
            <Text style={styles.codeText}>{house?.inviteCode || "------"}</Text>
          </View>
        </View>

        {/* Members */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>House Members</Text>

            {members.length > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{members.length}</Text>
                </View>
            )}
          </View>

          {members.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No members yet</Text>

                <Text style={styles.emptyText}>
                  Share your invite code to add someone to your house.
                </Text>
              </View>
          ) : (
              members.map((member) => (
                  <View key={member.id} style={styles.memberCard}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {(member.name || "?").charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {member.name || "House member"}
                      </Text>

                      {member.email ? (
                          <Text style={styles.memberEmail}>{member.email}</Text>
                      ) : null}
                    </View>

                    {member.userId === user?.uid && (
                        <View style={styles.youPill}>
                          <Text style={styles.youText}>You</Text>
                        </View>
                    )}
                  </View>
              ))
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, styles.sectionTitleSolo]}>
            Quick Actions
          </Text>

          <View style={styles.actionGrid}>
            {actions.map((action) => (
                <Pressable
                    key={action.route}
                    style={({ pressed }) => [
                      styles.actionCard,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => router.push(action.route as any)}
                >
                  <View
                      style={[styles.actionIconWrap, { backgroundColor: action.tint }]}
                  >
                    <Text style={styles.actionEmoji}>{action.emoji}</Text>
                  </View>

                  <Text style={styles.actionTitle}>{action.title}</Text>

                  <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
                </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    padding: 20,
    paddingTop: 70,
    paddingBottom: 140, // clears the floating settings button
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },

  pressed: {
    opacity: 0.75,
  },

  // HEADER
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 28,
  },

  headerText: {
    flex: 1,
    paddingRight: 12,
  },

  greeting: {
    fontSize: 42,
    fontWeight: "800",
    color: COLORS.title,
    letterSpacing: -1,
  },

  headerSubtitle: {
    marginTop: 4,
    fontSize: 17,
    color: COLORS.subtitle,
  },

  accountButton: {
    marginTop: 10,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: COLORS.chip,
  },

  accountButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.subtitle,
  },

  // HOUSE CARD
  houseCard: {
    backgroundColor: COLORS.lavender,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 26,
    marginBottom: 14,
  },

  smallLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.accent,
    marginBottom: 6,
  },

  houseName: {
    fontSize: 32,
    fontWeight: "800",
    color: COLORS.lavenderText,
    letterSpacing: -0.5,
  },

  memberCount: {
    marginTop: 6,
    fontSize: 17,
    color: COLORS.lavenderText,
    opacity: 0.7,
  },

  // INVITE CARD
  inviteCard: {
    backgroundColor: COLORS.card,
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingVertical: 22,
    marginBottom: 32,
  },

  inviteLabel: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.title,
    marginBottom: 6,
  },

  inviteDescription: {
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.subtitle,
    marginBottom: 18,
  },

  codeBox: {
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: "center",
    backgroundColor: COLORS.skyBlue,
  },

  codeText: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 6,
    color: COLORS.skyBlueText,
  },

  // SECTIONS
  section: {
    marginBottom: 20,
  },

  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.title,
  },

  sectionTitleSolo: {
    marginBottom: 14,
  },

  badge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.badgeBg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginLeft: 12,
  },

  badgeText: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.badgeText,
  },

  // MEMBERS
  memberCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 12,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  avatarText: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.lavenderText,
  },

  memberInfo: {
    flex: 1,
  },

  memberName: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.title,
  },

  memberEmail: {
    marginTop: 3,
    fontSize: 15,
    color: COLORS.muted,
  },

  youPill: {
    backgroundColor: COLORS.mint,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },

  youText: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.mintText,
  },

  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 22,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.title,
    marginBottom: 6,
  },

  emptyText: {
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.subtitle,
  },

  // QUICK ACTIONS
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  actionCard: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 20,
    marginBottom: 14,
  },

  actionIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  actionEmoji: {
    fontSize: 26,
  },

  actionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.title,
  },

  actionSubtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.subtitle,
  },
});