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
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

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

      // Short confirmation popup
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your House</Text>

        <Text style={styles.subtitle}>
          Create a house or join one with an invite code.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create a House</Text>

        <Text style={styles.label}>House name</Text>

        <TextInput
          value={houseName}
          onChangeText={setHouseName}
          placeholder="e.g. HomeBase"
          placeholderTextColor="#999"
          style={styles.input}
        />

        <Pressable
          style={styles.button}
          onPress={createHouse}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              Create House
            </Text>
          )}
        </Pressable>
      </View>

      <View style={styles.divider}>
        <View style={styles.line} />

        <Text style={styles.or}>OR</Text>

        <View style={styles.line} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Join a House</Text>

        <Text style={styles.label}>Invite code</Text>

        <TextInput
          value={inviteCode}
          onChangeText={setInviteCode}
          placeholder="Enter 6-character code"
          placeholderTextColor="#999"
          autoCapitalize="characters"
          style={styles.input}
        />

        <Pressable
          style={styles.button}
          onPress={joinHouse}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              Join House
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F5",
    padding: 24,
    justifyContent: "center",
  },

  header: {
    marginBottom: 28,
  },

  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#111",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 16,
    color: "#666",
    lineHeight: 23,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 2,
  },

  cardTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: "#111",
    marginBottom: 18,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 7,
  },

  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#111",
    backgroundColor: "#FAFAFA",
    marginBottom: 14,
  },

  button: {
    height: 50,
    borderRadius: 12,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },

  line: {
    flex: 1,
    height: 1,
    backgroundColor: "#DDD",
  },

  or: {
    marginHorizontal: 12,
    color: "#888",
    fontWeight: "600",
  },
});