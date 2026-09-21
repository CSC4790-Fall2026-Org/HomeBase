import { router } from "expo-router";
import {
    addDoc,
    collection,
    doc,
    getDocs,
    query,
    updateDoc,
    where,
} from "firebase/firestore";
import { useState } from "react";
import {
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
  return Math.random()
    .toString(36)
    .substring(2, 8)
    .toUpperCase();
}

export default function HouseScreen() {
  const { user } = useAuth();

  const [houseName, setHouseName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);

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

      const code = generateInviteCode();

      const houseRef = await addDoc(collection(db, "houses"), {
        name: houseName.trim(),
        inviteCode: code,
        createdBy: user.uid,
      });

      await updateDoc(doc(db, "users", user.uid), {
        houseId: houseRef.id,
      });

      await addDoc(
        collection(db, "houses", houseRef.id, "members"),
        {
          userId: user.uid,
name: user.displayName || user.email?.split("@")[0] || "User",
          email: user.email || "",
        }
      );

      Alert.alert(
        "House created!",
        `Your invite code is ${code}`
      );

      router.replace("/home");
    } catch (error) {
      console.error(error);

      Alert.alert(
        "Error",
        "We couldn't create the house."
      );
    } finally {
      setLoading(false);
    }
  };

  const joinHouse = async () => {
    if (!user) {
      Alert.alert("Not signed in", "Please sign in first.");
      return;
    }

    if (!inviteCode.trim()) {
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
        where(
          "inviteCode",
          "==",
          inviteCode.trim().toUpperCase()
        )
      );

      const snapshot = await getDocs(houseQuery);

      if (snapshot.empty) {
        Alert.alert(
          "House not found",
          "Check the invite code and try again."
        );
        return;
      }

      const houseDoc = snapshot.docs[0];
      const houseId = houseDoc.id;

      await updateDoc(doc(db, "users", user.uid), {
        houseId,
      });

      await addDoc(
        collection(db, "houses", houseId, "members"),
        {
          userId: user.uid,
          name: user.email?.split("@")[0] || "User",
          email: user.email || "",
        }
      );

      Alert.alert(
        "Welcome!",
        `You joined ${houseDoc.data().name}.`
      );

      router.replace("/home");
    } catch (error) {
      console.error(error);

      Alert.alert(
        "Error",
        "We couldn't join the house."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Your HomeBase
      </Text>

      <Text style={styles.subtitle}>
        Create a house or join one with an invite code.
      </Text>

      {/* CREATE HOUSE */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Create a House
        </Text>

        <TextInput
          style={styles.input}
          placeholder="House name"
          value={houseName}
          onChangeText={setHouseName}
        />

        <Pressable
          style={styles.button}
          onPress={createHouse}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Creating..." : "Create House"}
          </Text>
        </Pressable>
      </View>

      {/* JOIN HOUSE */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Join a House
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Invite code"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
        />

        <Pressable
          style={styles.button}
          onPress={joinHouse}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Joining..." : "Join House"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FBFF",
    padding: 24,
    justifyContent: "center",
  },

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: "#214F86",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 15,
    color: "#71839A",
    marginBottom: 25,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E4ECF5",
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#234B73",
    marginBottom: 12,
  },

  input: {
    borderWidth: 1,
    borderColor: "#D9E3EE",
    borderRadius: 10,
    padding: 13,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
  },

  button: {
    backgroundColor: "#2465B1",
    borderRadius: 10,
    padding: 13,
    alignItems: "center",
  },

  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});