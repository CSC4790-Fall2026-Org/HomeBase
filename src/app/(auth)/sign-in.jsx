import { router } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { auth } from "../../services/firebase";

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
  error: "#C65B72",
};

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      await signInWithEmailAndPassword(auth, email.trim(), password);

      // Login successful → go directly to Home
      router.replace("/");
    } catch (e) {
      if (e instanceof Error) {
        setError(e.message);
      } else {
        setError("Unable to sign in. Please try again.");
      }
    } finally {
      setLoading(false);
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
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>⌂</Text>
          </View>

          <Text style={styles.eyebrow}>WELCOME TO HOMEBASE</Text>

          <Text style={styles.title}>Welcome Back</Text>

          <Text style={styles.subtitle}>
            Your home, your people, all in one place.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign in to your account</Text>

          <Text style={styles.label}>Email address</Text>

          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={COLORS.muted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            editable={!loading}
            selectionColor={COLORS.accent}
          />

          <Text style={styles.label}>Password</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor={COLORS.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="current-password"
            editable={!loading}
            selectionColor={COLORS.accent}
            onSubmitEditing={handleSignIn}
            returnKeyType="go"
          />

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressed,
              loading && styles.disabledButton,
            ]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.lavenderText} />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.signupContainer}>
          <Text style={styles.signupPrompt}>New to HomeBase?</Text>

          <Pressable
            onPress={() => router.push("/sign-up")}
            disabled={loading}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.link}>Create an account</Text>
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
    paddingVertical: 32,
  },

  header: {
    alignItems: "center",
    marginBottom: 30,
  },

  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: COLORS.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  logoText: {
    fontSize: 38,
    color: COLORS.title,
    fontWeight: "600",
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
    textAlign: "center",
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.subtitle,
    lineHeight: 22,
    textAlign: "center",
  },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.title,
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 2,
  },

  cardTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
    marginBottom: 22,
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
    marginBottom: 18,
    fontSize: 15,
    color: COLORS.body,
    backgroundColor: COLORS.background,
  },

  button: {
    backgroundColor: COLORS.lavender,
    paddingHorizontal: 16,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },

  buttonText: {
    color: COLORS.lavenderText,
    fontSize: 15,
    fontWeight: "700",
  },

  pressed: {
    opacity: 0.75,
  },

  disabledButton: {
    opacity: 0.7,
  },

  errorBox: {
    backgroundColor: COLORS.badgeBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },

  error: {
    color: COLORS.error,
    fontSize: 13,
    lineHeight: 19,
  },

  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 24,
  },

  signupPrompt: {
    color: COLORS.subtitle,
    fontSize: 14,
    marginRight: 5,
  },

  link: {
    color: COLORS.title,
    fontSize: 14,
    fontWeight: "700",
    textDecorationLine: "underline",
  },

  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 28,
  },
});