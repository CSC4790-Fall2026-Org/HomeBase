import { router } from "expo-router";
import {
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { useRef, useState } from "react";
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

import { auth, db } from "../../services/firebase";

const COLORS = {
  background: "#FFFBF7",
  card: "#FFFFFF",
  title: "#4A4458",
  subtitle: "#8A8398",
  muted: "#8A8398",
  body: "#4A4458",
  lavender: "#E3D9FF",
  lavenderText: "#4A4458",
  skyBlue: "#D6ECFF",
  badgeBg: "#FFD9E8",
  border: "#EEE9F5",
};

export default function SignUp() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const lastNameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const handleSignUp = async () => {
    setError("");

    if (!firstName.trim() || !lastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);

      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const user = result.user;

      await updateProfile(user, {
        displayName: `${firstName.trim()} ${lastName.trim()}`,
      });

      await setDoc(doc(db, "users", user.uid), {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: user.email,
        houseId: null,
        createdAt: new Date().toISOString(),
      });

      // The user is signed in, but does not have a house yet.
      router.replace("/");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong creating your account."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.keyboardView}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header and matching Sign In logo */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>⌂</Text>
          </View>

          <Text style={styles.eyebrow}>WELCOME TO HOMEBASE</Text>

          <Text style={styles.title}>Create Account</Text>

          <Text style={styles.subtitle}>
            Let's make HomeBase feel like home.
          </Text>
        </View>

        {/* Sign Up form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>A little about you</Text>

          <Text style={styles.helperText}>
            Create an account to get started with your household.
          </Text>

          <Text style={styles.label}>First name</Text>
          <TextInput
            style={styles.input}
            placeholder="Your first name"
            placeholderTextColor={COLORS.muted}
            value={firstName}
            onChangeText={setFirstName}
            autoCapitalize="words"
            autoComplete="given-name"
            editable={!loading}
            returnKeyType="next"
            onSubmitEditing={() => lastNameRef.current?.focus()}
            submitBehavior="submit"
          />

          <Text style={styles.label}>Last name</Text>
          <TextInput
            ref={lastNameRef}
            style={styles.input}
            placeholder="Your last name"
            placeholderTextColor={COLORS.muted}
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
            autoComplete="family-name"
            editable={!loading}
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            submitBehavior="submit"
          />

          <Text style={styles.label}>Email address</Text>
          <TextInput
            ref={emailRef}
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor={COLORS.muted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            editable={!loading}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            ref={passwordRef}
            style={styles.input}
            placeholder="At least 6 characters"
            placeholderTextColor={COLORS.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            editable={!loading}
            returnKeyType="done"
            onSubmitEditing={handleSignUp}
          />

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && !loading && styles.buttonPressed,
              loading && styles.buttonDisabled,
            ]}
            onPress={handleSignUp}
            disabled={loading}
          >
            {loading ? (
              <View style={styles.loadingContent}>
                <ActivityIndicator size="small" color={COLORS.title} />
                <Text style={styles.buttonText}>Creating account...</Text>
              </View>
            ) : (
              <Text style={styles.buttonText}>Create my account</Text>
            )}
          </Pressable>

          <View style={styles.signInRow}>
            <Text style={styles.signInText}>Already have an account?</Text>

            <Pressable
              onPress={() => router.push("/sign-in")}
              disabled={loading}
              hitSlop={8}
            >
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
  },

  header: {
    alignItems: "center",
    marginBottom: 28,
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
    textAlign: "center",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.subtitle,
    textAlign: "center",
    lineHeight: 21,
  },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#4A4458",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },

  cardTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
    marginBottom: 6,
  },

  helperText: {
    fontSize: 13,
    color: COLORS.subtitle,
    lineHeight: 19,
    marginBottom: 22,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.body,
    marginBottom: 8,
  },

  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: COLORS.body,
    marginBottom: 12,
  },

  errorBox: {
    backgroundColor: COLORS.badgeBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },

  error: {
    color: COLORS.title,
    fontSize: 13,
    lineHeight: 19,
  },

  button: {
    backgroundColor: COLORS.lavender,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    minHeight: 54,
  },

  buttonPressed: {
    opacity: 0.8,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  buttonText: {
    color: COLORS.lavenderText,
    fontSize: 15,
    fontWeight: "700",
  },

  loadingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  signInRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 22,
    gap: 5,
  },

  signInText: {
    color: COLORS.subtitle,
    fontSize: 13,
  },

  link: {
    color: COLORS.title,
    fontSize: 13,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});