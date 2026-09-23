import { router } from "expo-router";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type Message = {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAt?: {
    seconds: number;
    nanoseconds: number;
  };
};

export default function ChatScreen() {
  const { user } = useAuth();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // Find the user's house
  useEffect(() => {
    const loadHouse = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        const data = userDoc.data();

        if (data?.houseId) {
          setHouseId(data.houseId);
        } else {
          setHouseId(null);
        }
      } catch (error) {
        console.error("LOAD HOUSE ERROR:", error);
      } finally {
        setLoading(false);
      }
    };

    loadHouse();
  }, [user]);

  // Listen for new messages in real time
  useEffect(() => {
    if (!houseId) {
      return;
    }

    const messagesRef = collection(
      db,
      "houses",
      houseId,
      "messages"
    );

    const messagesQuery = query(
      messagesRef,
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const newMessages: Message[] = snapshot.docs.map(
          (messageDoc) => ({
            id: messageDoc.id,
            ...(messageDoc.data() as Omit<Message, "id">),
          })
        );

        setMessages(newMessages);

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({
            animated: true,
          });
        }, 100);
      },
      (error) => {
        console.error("CHAT LISTENER ERROR:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  const sendMessage = async () => {
    if (!user || !houseId || !text.trim() || sending) {
      return;
    }

    const messageText = text.trim();

    setText("");
    setSending(true);

    try {
      const senderName =
        user.displayName ||
        user.email?.split("@")[0] ||
        "HomeBase Member";

      await addDoc(
        collection(
          db,
          "houses",
          houseId,
          "messages"
        ),
        {
          text: messageText,
          senderId: user.uid,
          senderName,
          createdAt: serverTimestamp(),
        }
      );
    } catch (error) {
      console.error("SEND MESSAGE ERROR:", error);
      setText(messageText);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.message}>
          Please sign in to use Home Chat.
        </Text>

        <Pressable
          style={styles.button}
          onPress={() => router.replace("/sign-in")}
        >
          <Text style={styles.buttonText}>Sign In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!houseId) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>No House Yet</Text>

        <Text style={styles.message}>
          Join or create a house before using group chat.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
        keyboardVerticalOffset={90}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            Home Chat
          </Text>

          <Text style={styles.headerSubtitle}>
            Talk with everyone in your house
          </Text>
        </View>

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messages}
          renderItem={({ item }) => {
            const isMine = item.senderId === user.uid;

            return (
              <View
                style={[
                  styles.messageRow,
                  isMine
                    ? styles.myRow
                    : styles.otherRow,
                ]}
              >
                {!isMine && (
                  <Text style={styles.senderName}>
                    {item.senderName}
                  </Text>
                )}

                <View
                  style={[
                    styles.bubble,
                    isMine
                      ? styles.myBubble
                      : styles.otherBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      isMine
                        ? styles.myMessageText
                        : styles.otherMessageText,
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                No messages yet
              </Text>

              <Text style={styles.emptyText}>
                Start the conversation with your house.
              </Text>
            </View>
          }
        />

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Message your house..."
            placeholderTextColor="#999"
            multiline
            maxLength={1000}
            editable={!sending}
            onSubmitEditing={sendMessage}
          />

          <Pressable
            style={[
              styles.sendButton,
              (!text.trim() || sending) &&
                styles.sendButtonDisabled,
            ]}
            onPress={sendMessage}
            disabled={!text.trim() || sending}
          >
            <Text style={styles.sendText}>
              Send
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F4EF",
  },

  keyboard: {
    flex: 1,
  },

  center: {
    flex: 1,
    backgroundColor: "#F7F4EF",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E1DA",
  },

  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#222222",
  },

  headerSubtitle: {
    marginTop: 4,
    fontSize: 14,
    color: "#777777",
  },

  messages: {
    padding: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },

  messageRow: {
    marginBottom: 14,
    maxWidth: "82%",
  },

  myRow: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },

  otherRow: {
    alignSelf: "flex-start",
    alignItems: "flex-start",
  },

  senderName: {
    fontSize: 12,
    color: "#777777",
    marginBottom: 4,
    marginLeft: 4,
  },

  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },

  myBubble: {
    backgroundColor: "#333333",
    borderBottomRightRadius: 5,
  },

  otherBubble: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: "#E5E1DA",
  },

  messageText: {
    fontSize: 16,
    lineHeight: 21,
  },

  myMessageText: {
    color: "#FFFFFF",
  },

  otherMessageText: {
    color: "#222222",
  },

  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333333",
  },

  emptyText: {
    marginTop: 8,
    fontSize: 14,
    color: "#777777",
    textAlign: "center",
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E1DA",
  },

  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 110,
    backgroundColor: "#F7F4EF",
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#222222",
  },

  sendButton: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    backgroundColor: "#333333",
    alignItems: "center",
    justifyContent: "center",
  },

  sendButtonDisabled: {
    opacity: 0.4,
  },

  sendText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#222222",
    marginBottom: 10,
  },

  message: {
    fontSize: 16,
    color: "#777777",
    textAlign: "center",
    marginBottom: 20,
  },

  button: {
    backgroundColor: "#333333",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 10,
  },

  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
});