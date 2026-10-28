import { router } from "expo-router";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { useState } from "react";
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

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

const COLORS = {
  background: "#FFFBF7",
  card: "#FFFFFF",
  title: "#4A4458",
  subtitle: "#8A8398",
  muted: "#8A8398",
  body: "#4A4458",
  lavender: "#E3D9FF",
  lavenderText: "#4A4458",
  accent: "#4A4458",
  skyBlue: "#D6ECFF",
  skyBlueText: "#4A4458",
  badgeBg: "#FFD9E8",
  badgeText: "#4A4458",
  chip: "#F3F1F7",
  mint: "#D4F5E0",
  border: "#EEE9F5",
};

function generateInviteCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let code = "";

  for (let i = 0; i < 6; i++) {
    code += characters.charAt(
      Math.floor(Math.random() * characters.length)
    );
  }

  return code;
}

export default function HouseScreen() {
  const { user } = useAuth();

  const [houseName, setHouseName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);

  const getUserName = () => {
    if (user?.displayName) {
      return user.displayName;
    }

    return user?.email?.split("@")[0] || "User";
  };

  const createHouse = async () => {
    if (!user) {
      Alert.alert("Not signed in", "Please sign in first.");
      return;
    }

    if (!houseName.trim()) {
      Alert.alert("Missing house name", "Enter a name for your house.");
      return;
    }

    try {
      setLoading(true);

      // Find a unique invite code
      let code = generateInviteCode();
      let codeExists = true;

      while (codeExists) {
        const existingHouseQuery = query(
          collection(db, "houses"),
          where("inviteCode", "==", code)
        );

        const existingHouses = await getDocs(existingHouseQuery);

        if (existingHouses.empty) {
          codeExists = false;
        } else {
          code = generateInviteCode();
        }
      }

      // Create house
      const houseRef = doc(collection(db, "houses"));

      await setDoc(houseRef, {
        name: houseName.trim(),
        inviteCode: code,
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
      });

      // Add creator as a member
      await setDoc(
        doc(db, "houses", houseRef.id, "members", user.uid),
        {
          userId: user.uid,
          name: getUserName(),
          email: user.email || "",
          joinedAt: new Date().toISOString(),
        }
      );

      // Save house ID to user
      await setDoc(
        doc(db, "users", user.uid),
        {
          email: user.email || "",
          houseId: houseRef.id,
        },
        { merge: true }
      );

      console.log("HOUSE CREATED:", houseRef.id);
      console.log("INVITE CODE:", code);

      setLoading(false);

      Alert.alert(
        "House created!",
        `Invite code: ${code}`,
        [
          {
            text: "Continue",
            onPress: () => {
              router.replace("/(tabs)/home");
            },
          },
        ]
      );
    } catch (error: any) {
      setLoading(false);

      console.error("CREATE HOUSE ERROR:", error);

      Alert.alert(
        "Create House Error",
        error?.message || String(error)
      );
    }
  };

  const joinHouse = async () => {
    if (!user) {
      Alert.alert("Not signed in", "Please sign in first.");
      return;
    }

    const code = inviteCode.trim().toUpperCase();

    if (!code) {
      Alert.alert(
        "Missing invite code",
        "Enter the house invite code."
      );
      return;
    }

    try {
      setLoading(true);

      const houseQuery = query(
        collection(db, "houses"),
        where("inviteCode", "==", code)
      );

      const snapshot = await getDocs(houseQuery);

      if (snapshot.empty) {
        setLoading(false);

        Alert.alert(
          "House not found",
          "That invite code isn't valid. Check the code and try again."
        );

        return;
      }

      const houseDoc = snapshot.docs[0];
      const houseId = houseDoc.id;
      const houseData = houseDoc.data();

      // Add user to house
      await setDoc(
        doc(db, "houses", houseId, "members", user.uid),
        {
          userId: user.uid,
          name: getUserName(),
          email: user.email || "",
          joinedAt: new Date().toISOString(),
        }
      );

      // Save house ID to user
      await setDoc(
        doc(db, "users", user.uid),
        {
          email: user.email || "",
          houseId: houseId,
        },
        { merge: true }
      );

      setLoading(false);

      Alert.alert(
        "Welcome!",
        `You joined ${houseData.name}.`,
        [
          {
            text: "Continue",
            onPress: () => {
              router.replace("/(tabs)/home");
            },
          },
        ]
      );
    } catch (error: any) {
      setLoading(false);

      console.error("JOIN HOUSE ERROR:", error);

      Alert.alert(
        "Join House Error",
        error?.message || String(error)
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>HOMEBASE</Text>

          <Text style={styles.title}>Your House</Text>

          <Text style={styles.subtitle}>
            Create a house or join one with an invite code.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.createIcon}>
              <Text style={styles.iconText}>⌂</Text>
            </View>

            <View style={styles.cardHeadingText}>
              <Text style={styles.cardTitle}>Create a House</Text>
              <Text style={styles.cardDescription}>
                Start your shared home space.
              </Text>
            </View>
          </View>

          <Text style={styles.label}>House name</Text>

          <TextInput
            value={houseName}
            onChangeText={setHouseName}
            placeholder="e.g. HomeBase"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
            selectionColor={COLORS.accent}
            editable={!loading}
            returnKeyType="done"
            onSubmitEditing={createHouse}
          />

          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.createButton,
              pressed && styles.pressed,
              loading && styles.disabledButton,
            ]}
            onPress={createHouse}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.lavenderText} />
            ) : (
              <Text style={styles.buttonText}>Create House</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.divider}>
          <View style={styles.line} />
          <View style={styles.orPill}>
            <Text style={styles.or}>OR</Text>
          </View>
          <View style={styles.line} />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.joinIcon}>
              <Text style={styles.iconText}>↗</Text>
            </View>

            <View style={styles.cardHeadingText}>
              <Text style={styles.cardTitle}>Join a House</Text>
              <Text style={styles.cardDescription}>
                Already have an invite code?
              </Text>
            </View>
          </View>

          <Text style={styles.label}>Invite code</Text>

          <TextInput
            value={inviteCode}
            onChangeText={setInviteCode}
            placeholder="Enter 6-character code"
            placeholderTextColor={COLORS.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            style={[styles.input, styles.inviteInput]}
            selectionColor={COLORS.accent}
            editable={!loading}
            returnKeyType="done"
            onSubmitEditing={joinHouse}
          />

          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.joinButton,
              pressed && styles.pressed,
              loading && styles.disabledButton,
            ]}
            onPress={joinHouse}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.skyBlueText} />
            ) : (
              <Text style={styles.buttonText}>Join House</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.footer}>
          A little space to make home feel like yours.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
  },

  header: {
    marginBottom: 26,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    color: COLORS.subtitle,
    marginBottom: 10,
  },

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: COLORS.title,
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.subtitle,
    lineHeight: 22,
  },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.title,
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 2,
  },

  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
  },

  cardHeadingText: {
    flex: 1,
  },

  createIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  joinIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.skyBlue,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  iconText: {
    fontSize: 25,
    fontWeight: "600",
    color: COLORS.title,
  },

  cardTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
    marginBottom: 4,
  },

  cardDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.subtitle,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.title,
    marginBottom: 8,
  },

  input: {
    height: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.body,
    backgroundColor: COLORS.background,
    marginBottom: 14,
  },

  inviteInput: {
    letterSpacing: 1.5,
  },

  button: {
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  createButton: {
    backgroundColor: COLORS.lavender,
  },

  joinButton: {
    backgroundColor: COLORS.skyBlue,
  },

  buttonText: {
    color: COLORS.title,
    fontSize: 15,
    fontWeight: "700",
  },

  pressed: {
    opacity: 0.75,
  },

  disabledButton: {
    opacity: 0.7,
  },

  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    marginTop: 1,
  },

  line: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },

  orPill: {
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.chip,
  },

  or: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },

  footer: {
    marginTop: 8,
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 12,
  },
});