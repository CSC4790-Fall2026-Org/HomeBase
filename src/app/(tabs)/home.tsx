import { useAuth } from "@/context/AuthContext";
import { Text, View } from "react-native";

export default function HomeScreen() {
  const { user, loading } = useAuth();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 24 }}>
        {loading ? "Loading..." : "HOME IS WORKING"}
      </Text>

      <Text style={{ marginTop: 20 }}>
        {user ? user.email : "NO USER"}
      </Text>
    </View>
  );
}