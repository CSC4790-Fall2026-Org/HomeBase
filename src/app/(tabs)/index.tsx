import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { signOut } from "firebase/auth";
import { auth } from "@/services/firebase";

export default function HomeScreen() {
  const { user, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut(auth);
    router.replace("/sign-in");
  };

  return (
      <View style={styles.container}>
        <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.logo}>HomeBase</Text>

            <Pressable style={styles.notificationButton}>
              <Text style={styles.notificationIcon}>♧</Text>
            </Pressable>
          </View>

          {/* Greeting */}
          <View style={styles.greeting}>
            <Text style={styles.greetingTitle}>
              Good morning! 👋//can make this based off of the specific person
            </Text>
            <Text style={styles.greetingSubtitle}>
              You're all set for a great week.
            </Text>
          </View>

          {/* Household Card */}
          <Pressable style={styles.householdCard}>
            <View style={styles.houseIconContainer}>
              <Text style={styles.houseIcon}>⌂</Text>
            </View>

            <View style={styles.householdInfo}>
              <Text style={styles.householdName}>818</Text>
              <Text style={styles.householdMembers}>
                4 roommates
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </Pressable>

          {/* Quick Navigation */}
          <View style={styles.quickNav}>
            <QuickNavButton
                icon="▣"
                label="Schedule"
                onPress={() => router.push("/calendar")}
            />

            <QuickNavButton
                icon="✓"
                label="Chores"
                onPress={() => router.push("/chores")}
            />

            <QuickNavButton
                icon="🛒"
                label="Shopping"
                onPress={() => router.push("/groceries")}
            />

            <QuickNavButton
                icon="💬"
                label="Chat"
                onPress={() => router.push("/chat")}
            />
          </View>

          {/* Who's Home */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardIcon}>⌂</Text>
                <Text style={styles.cardTitle}>Who's Home?</Text>
              </View>

              <Pressable>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            <View style={styles.roommates}>
              <Roommate
                  initials="MW"
                  name="Mariah"
                  status="Home"
                  color="#C7E8D1"
              />

              <Roommate
                  initials="ES"
                  name="Emma"
                  status="Home"
                  color="#E4EFC1"
              />

              <Roommate
                  initials="KL"
                  name="Katie"
                  status="Home"
                  color="#F8DDB8"
              />

              <Roommate
                  initials="JD"
                  name="Julia"
                  status="Out"
                  color="#E2D3F4"
                  out
              />
            </View>
          </View>

          {/* Today's Schedule */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardIcon}>▣</Text>
                <Text style={styles.cardTitle}>Today</Text>
              </View>

              <Pressable onPress={() => router.push("/calendar")}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>

            <TodayItem
                icon="▣"
                iconBackground="#DCEEFF"
                title="Class: CS 2405"
                time="9:00 AM – 10:15 AM"
                onPress={() => router.push("/calendar")}
            />

            <TodayItem
                icon="🛒"
                iconBackground="#DDF3E4"
                title="Grocery Shopping"
                time="4:00 PM"
                onPress={() => router.push("/groceries")}
            />

            <TodayItem
                icon="🍴"
                iconBackground="#F9DCE9"
                title="Dinner @ Apartment"
                time="7:00 PM"
                onPress={() => router.push("/calendar")}
                last
            />
          </View>

          {/* Authentication */}
          {!loading && user && (
              <View style={styles.accountSection}>
                <Text style={styles.accountText}>
                  Signed in as {user.email}
                </Text>

                <Pressable
                    style={styles.signOutButton}
                    onPress={handleSignOut}
                >
                  <Text style={styles.signOutText}>Sign Out</Text>
                </Pressable>
              </View>
          )}
        </ScrollView>

        {/* Bottom Navigation */}
        <View style={styles.bottomNav}>
          <BottomNavItem
              icon="⌂"
              label="Home"
              active
              onPress={() => router.replace("/")}
          />

          <BottomNavItem
              icon="▣"
              label="Schedule"
              onPress={() => router.push("/calendar")}
          />

          <BottomNavItem
              icon="✓"
              label="Chores"
              onPress={() => router.push("/chores")}
          />

          <BottomNavItem
              icon="🛒"
              label="Shopping"
              onPress={() => router.push("/groceries")}
          />

          <BottomNavItem
              icon="☰"
              label="More"
              onPress={() => {}}
          />
        </View>
      </View>
  );
}

/* ---------------- QUICK NAV ---------------- */

function QuickNavButton({
                          icon,
                          label,
                          onPress,
                        }: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  return (
      <Pressable style={styles.quickButton} onPress={onPress}>
        <View style={styles.quickIcon}>
          <Text style={styles.quickIconText}>{icon}</Text>
        </View>

        <Text style={styles.quickLabel}>{label}</Text>
      </Pressable>
  );
}

/* ---------------- ROOMMATE ---------------- */

function Roommate({
                    initials,
                    name,
                    status,
                    color,
                    out = false,
                  }: {
  initials: string;
  name: string;
  status: string;
  color: string;
  out?: boolean;
}) {
  return (
      <View style={styles.roommate}>
        <View
            style={[
              styles.avatar,
              { backgroundColor: color },
              out && styles.avatarOut,
            ]}
        >
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <Text style={styles.roommateName}>{name}</Text>

        <Text
            style={[
              styles.roommateStatus,
              out && styles.outStatus,
            ]}
        >
          {status}
        </Text>
      </View>
  );
}

/* ---------------- TODAY ITEM ---------------- */

function TodayItem({
                     icon,
                     iconBackground,
                     title,
                     time,
                     onPress,
                     last = false,
                   }: {
  icon: string;
  iconBackground: string;
  title: string;
  time: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
      <Pressable
          style={[styles.todayItem, last && styles.lastTodayItem]}
          onPress={onPress}
      >
        <View
            style={[
              styles.todayIcon,
              { backgroundColor: iconBackground },
            ]}
        >
          <Text style={styles.todayIconText}>{icon}</Text>
        </View>

        <View style={styles.todayInfo}>
          <Text style={styles.todayTitle}>{title}</Text>
          <Text style={styles.todayTime}>{time}</Text>
        </View>

        <Text style={styles.arrow}>›</Text>
      </Pressable>
  );
}

/* ---------------- BOTTOM NAV ---------------- */

function BottomNavItem({
                         icon,
                         label,
                         active = false,
                         onPress,
                       }: {
  icon: string;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
      <Pressable style={styles.bottomItem} onPress={onPress}>
        <Text
            style={[
              styles.bottomIcon,
              active && styles.bottomIconActive,
            ]}
        >
          {icon}
        </Text>

        <Text
            style={[
              styles.bottomLabel,
              active && styles.bottomLabelActive,
            ]}
        >
          {label}
        </Text>
      </Pressable>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FBFF",
  },

  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 45,
    paddingBottom: 25,
  },

  /* Header */

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  logo: {
    fontSize: 27,
    fontWeight: "700",
    color: "#214F86",
    fontStyle: "italic",
  },

  notificationButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationIcon: {
    fontSize: 25,
    color: "#214F86",
  },

  /* Greeting */

  greeting: {
    marginBottom: 18,
  },

  greetingTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#173E70",
  },

  greetingSubtitle: {
    fontSize: 13,
    color: "#71839A",
    marginTop: 4,
  },

  /* Household */

  householdCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E4ECF5",

    shadowColor: "#7A9AB8",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 2,
  },

  houseIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#E8F2FF",
    alignItems: "center",
    justifyContent: "center",
  },

  houseIcon: {
    fontSize: 30,
    color: "#2465B1",
  },

  householdInfo: {
    flex: 1,
    marginLeft: 13,
  },

  householdName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1B477B",
  },

  householdMembers: {
    fontSize: 12,
    color: "#7A8DA3",
    marginTop: 3,
  },

  arrow: {
    fontSize: 27,
    color: "#5E7792",
  },

  /* Quick Navigation */

  quickNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  quickButton: {
    width: "23.5%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5ECF4",

    shadowColor: "#7A9AB8",
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 1,
  },

  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#E8F2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },

  quickIconText: {
    fontSize: 19,
    color: "#2465B1",
  },

  quickLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#375879",
  },

  /* Cards */

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingTop: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5ECF4",

    shadowColor: "#7A9AB8",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 1,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  cardIcon: {
    fontSize: 19,
    color: "#2163A9",
    marginRight: 7,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#234B73",
  },

  seeAll: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2670C8",
  },

  /* Roommates */

  roommates: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingBottom: 15,
  },

  roommate: {
    alignItems: "center",
    width: "24%",
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },

  avatarOut: {
    opacity: 0.7,
  },

  avatarText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#496B59",
  },

  roommateName: {
    fontSize: 11,
    fontWeight: "600",
    color: "#365675",
  },

  roommateStatus: {
    fontSize: 9,
    color: "#4C956C",
    marginTop: 2,
  },

  outStatus: {
    color: "#D77B8C",
  },

  /* Today's Events */

  todayItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EDF1F5",
  },

  lastTodayItem: {
    borderBottomWidth: 0,
  },

  todayIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  todayIconText: {
    fontSize: 17,
  },

  todayInfo: {
    flex: 1,
  },

  todayTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2D5276",
  },

  todayTime: {
    fontSize: 11,
    color: "#8294A7",
    marginTop: 3,
  },

  /* Account */

  accountSection: {
    marginTop: 5,
    alignItems: "center",
  },

  accountText: {
    fontSize: 11,
    color: "#8998A8",
    marginBottom: 8,
  },

  signOutButton: {
    paddingVertical: 8,
    paddingHorizontal: 18,
  },

  signOutText: {
    fontSize: 12,
    color: "#B56F7B",
    fontWeight: "600",
  },

  /* Bottom Navigation */

  bottomNav: {
    height: 72,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E2EAF2",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingBottom: 7,
  },

  bottomItem: {
    alignItems: "center",
    justifyContent: "center",
    width: "20%",
  },

  bottomIcon: {
    fontSize: 20,
    color: "#7890A8",
    marginBottom: 3,
  },

  bottomIconActive: {
    color: "#1766B7",
  },

  bottomLabel: {
    fontSize: 9,
    color: "#7890A8",
  },

  bottomLabelActive: {
    color: "#1766B7",
    fontWeight: "700",
  },
});

