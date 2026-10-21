import { router } from "expo-router";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { db, storage } from "@/services/firebase";

type MessageType = "text" | "image" | "gif";

type Message = {
  id: string;
  type: MessageType;
  text?: string;
  imageUrl?: string;
  gifUrl?: string;
  senderId: string;
  senderName: string;
  reactions?: Record<string, string[]>; // emoji -> array of uids
  createdAt?: {
    seconds: number;
    nanoseconds: number;
  };
};

type GiphyResult = {
  id: string;
  url: string;
};

const GIPHY_API_KEY = "gCNVDoH7dYgfRo5RWJM7BVkqIiCI3Sj7";

const REACTION_EMOJIS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];

export default function ChatScreen() {
  const { user } = useAuth();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [attachMenuVisible, setAttachMenuVisible] = useState(false);
  const [gifPickerVisible, setGifPickerVisible] = useState(false);
  const [activeReactionMessageId, setActiveReactionMessageId] = useState<
    string | null
  >(null);

  const [gifSearchText, setGifSearchText] = useState("");
  const [gifResults, setGifResults] = useState<GiphyResult[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const searchGiphyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    const messagesRef = collection(db, "houses", houseId, "messages");
    const messagesQuery = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const newMessages: Message[] = snapshot.docs.map((messageDoc) => ({
          id: messageDoc.id,
          ...(messageDoc.data() as Omit<Message, "id">),
        }));

        setMessages(newMessages);

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      },
      (error) => {
        console.error("CHAT LISTENER ERROR:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  const senderName =
    user?.displayName || user?.email?.split("@")[0] || "HomeBase Member";

  const sendMessage = async () => {
    if (!user || !houseId || !text.trim() || sending) {
      return;
    }

    const messageText = text.trim();
    setText("");
    setSending(true);

    try {
      await addDoc(collection(db, "houses", houseId, "messages"), {
        type: "text",
        text: messageText,
        senderId: user.uid,
        senderName,
        reactions: {},
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("SEND MESSAGE ERROR:", error);
      setText(messageText);
    } finally {
      setSending(false);
    }
  };

  const sendGif = async (gifUrl: string) => {
    if (!user || !houseId) return;

    setGifPickerVisible(false);
    setGifSearchText("");

    try {
      await addDoc(collection(db, "houses", houseId, "messages"), {
        type: "gif",
        gifUrl,
        senderId: user.uid,
        senderName,
        reactions: {},
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("SEND GIF ERROR:", error);
    }
  };

  const fetchGifs = async (searchText: string) => {
    setGifLoading(true);

    try {
      const endpoint = searchText.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(
            searchText
          )}&limit=24&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=24&rating=pg-13`;

      const response = await fetch(endpoint);
      const json = await response.json();

      const results: GiphyResult[] = (json.data || []).map((gif: any) => ({
        id: gif.id,
        url: gif.images?.fixed_width?.url || gif.images?.original?.url,
      }));

      setGifResults(results);
    } catch (error) {
      console.error("GIPHY FETCH ERROR:", error);
    } finally {
      setGifLoading(false);
    }
  };

  const onGifSearchChange = (value: string) => {
    setGifSearchText(value);

    if (searchGiphyTimeout.current) {
      clearTimeout(searchGiphyTimeout.current);
    }

    searchGiphyTimeout.current = setTimeout(() => {
      fetchGifs(value);
    }, 400);
  };

  const uploadChatImage = async (uri: string, houseId: string) => {
    const blob: Blob = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = () => resolve(xhr.response);
      xhr.onerror = () => reject(new TypeError("Network request failed"));
      xhr.responseType = "blob";
      xhr.open("GET", uri, true);
      xhr.send(null);
    });

    const filename = `chatImages/${houseId}/${Date.now()}.jpg`;
    const storageRef = ref(storage, filename);

    await uploadBytes(storageRef, blob);

    // @ts-ignore - close() exists on the RN Blob polyfill
    blob.close?.();

    return getDownloadURL(storageRef);
  };

  const pickAndSendPhoto = async () => {
    setAttachMenuVisible(false);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      console.warn("Photo library permission denied");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      allowsEditing: true,
    });

    if (result.canceled || !user || !houseId) return;

    try {
      setUploadingImage(true);
      const imageUrl = await uploadChatImage(result.assets[0].uri, houseId);

      await addDoc(collection(db, "houses", houseId, "messages"), {
        type: "image",
        imageUrl,
        senderId: user.uid,
        senderName,
        reactions: {},
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("SEND IMAGE ERROR:", error);
    } finally {
      setUploadingImage(false);
    }
  };

  const toggleReaction = async (message: Message, emoji: string) => {
    if (!user || !houseId) return;

    setActiveReactionMessageId(null);

    const messageRef = doc(db, "houses", houseId, "messages", message.id);
    const reactions = message.reactions || {};
    const alreadyReactedWithThis = reactions[emoji]?.includes(user.uid);

    try {
      if (alreadyReactedWithThis) {
        // tapping the same emoji again removes it
        await updateDoc(messageRef, {
          [`reactions.${emoji}`]: arrayRemove(user.uid),
        });
        return;
      }

      // enforce one reaction per user: remove any other emoji they'd picked
      const otherEmoji = Object.keys(reactions).find((key) =>
        reactions[key]?.includes(user.uid)
      );

      if (otherEmoji) {
        await updateDoc(messageRef, {
          [`reactions.${otherEmoji}`]: arrayRemove(user.uid),
        });
      }

      await updateDoc(messageRef, {
        [`reactions.${emoji}`]: arrayUnion(user.uid),
      });
    } catch (error) {
      console.error("REACTION ERROR:", error);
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
        <Text style={styles.message}>Please sign in to use Home Chat.</Text>
        <Pressable style={styles.button} onPress={() => router.replace("/sign-in")}>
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
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={90}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Home Chat</Text>
          <Text style={styles.headerSubtitle}>Talk with everyone in your house</Text>
        </View>

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messages}
          renderItem={({ item }) => {
            const isMine = item.senderId === user.uid;
            const reactionEntries = Object.entries(item.reactions || {}).filter(
              ([, uids]) => uids && uids.length > 0
            );
            const showingReactionBar = activeReactionMessageId === item.id;

            return (
              <View
                style={[styles.messageRow, isMine ? styles.myRow : styles.otherRow]}
              >
                {!isMine && <Text style={styles.senderName}>{item.senderName}</Text>}

                <Pressable
                  onLongPress={() =>
                    setActiveReactionMessageId(showingReactionBar ? null : item.id)
                  }
                >
                  <View
                    style={[
                      styles.bubble,
                      isMine ? styles.myBubble : styles.otherBubble,
                      item.type !== "text" && styles.mediaBubble,
                    ]}
                  >
                    {item.type === "text" && (
                      <Text
                        style={[
                          styles.messageText,
                          isMine ? styles.myMessageText : styles.otherMessageText,
                        ]}
                      >
                        {item.text}
                      </Text>
                    )}

                    {item.type === "image" && item.imageUrl && (
                      <ExpoImage
                        source={{ uri: item.imageUrl }}
                        style={styles.mediaImage}
                        contentFit="cover"
                      />
                    )}

                    {item.type === "gif" && item.gifUrl && (
                      <ExpoImage
                        source={{ uri: item.gifUrl }}
                        style={styles.mediaImage}
                        contentFit="cover"
                      />
                    )}
                  </View>
                </Pressable>

                {showingReactionBar && (
                  <View style={styles.reactionPicker}>
                    {REACTION_EMOJIS.map((emoji) => (
                      <Pressable
                        key={emoji}
                        onPress={() => toggleReaction(item, emoji)}
                        style={styles.reactionPickerEmoji}
                      >
                        <Text style={styles.reactionPickerEmojiText}>{emoji}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                {reactionEntries.length > 0 && (
                  <View
                    style={[
                      styles.reactionPillRow,
                      isMine ? styles.reactionPillRowMine : styles.reactionPillRowOther,
                    ]}
                  >
                    {reactionEntries.map(([emoji, uids]) => {
                      const reactedByMe = uids.includes(user.uid);
                      return (
                        <Pressable
                          key={emoji}
                          onPress={() => toggleReaction(item, emoji)}
                          style={[
                            styles.reactionPill,
                            reactedByMe && styles.reactionPillActive,
                          ]}
                        >
                          <Text style={styles.reactionPillText}>
                            {emoji} {uids.length}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptyText}>
                Start the conversation with your house.
              </Text>
            </View>
          }
        />

        {uploadingImage && (
          <View style={styles.uploadingBanner}>
            <ActivityIndicator size="small" />
            <Text style={styles.uploadingText}>Sending photo...</Text>
          </View>
        )}

        <View style={styles.inputRow}>
          <Pressable
            style={styles.attachButton}
            onPress={() => setAttachMenuVisible(true)}
          >
            <Text style={styles.attachButtonText}>+</Text>
          </Pressable>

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
              (!text.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={sendMessage}
            disabled={!text.trim() || sending}
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Attach menu */}
      <Modal visible={attachMenuVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setAttachMenuVisible(false)}
        >
          <View style={styles.attachMenu}>
            <Pressable style={styles.attachOption} onPress={pickAndSendPhoto}>
              <Text style={styles.attachOptionText}>📷 Photo from camera roll</Text>
            </Pressable>
            <Pressable
              style={styles.attachOption}
              onPress={() => {
                setAttachMenuVisible(false);
                setGifPickerVisible(true);
                fetchGifs("");
              }}
            >
              <Text style={styles.attachOptionText}>🎞️ Send a GIF</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* GIF picker */}
      <Modal visible={gifPickerVisible} animationType="slide" transparent>
        <View style={styles.gifModalOverlay}>
          <View style={styles.gifModalCard}>
            <View style={styles.gifModalHeader}>
              <Text style={styles.gifModalTitle}>Choose a GIF</Text>
              <Pressable
                onPress={() => {
                  setGifPickerVisible(false);
                  setGifSearchText("");
                }}
              >
                <Text style={styles.gifModalClose}>Close</Text>
              </Pressable>
            </View>

            <TextInput
              style={styles.gifSearchInput}
              value={gifSearchText}
              onChangeText={onGifSearchChange}
              placeholder="Search Giphy..."
              placeholderTextColor="#999"
            />

            {gifLoading ? (
              <View style={styles.gifLoadingWrap}>
                <ActivityIndicator size="small" />
              </View>
            ) : (
              <FlatList
                data={gifResults}
                keyExtractor={(item) => item.id}
                numColumns={3}
                contentContainerStyle={{ paddingBottom: 20 }}
                ListEmptyComponent={
                  <Text style={styles.gifEmptyText}>No GIFs found.</Text>
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.gifThumbWrap}
                    onPress={() => sendGif(item.url)}
                  >
                    <ExpoImage
                      source={{ uri: item.url }}
                      style={styles.gifThumb}
                      contentFit="cover"
                    />
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F4EF" },
  keyboard: { flex: 1 },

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
  headerTitle: { fontSize: 24, fontWeight: "700", color: "#222222" },
  headerSubtitle: { marginTop: 4, fontSize: 14, color: "#777777" },

  messages: { padding: 16, paddingBottom: 20, flexGrow: 1 },

  messageRow: { marginBottom: 14, maxWidth: "82%" },
  myRow: { alignSelf: "flex-end", alignItems: "flex-end" },
  otherRow: { alignSelf: "flex-start", alignItems: "flex-start" },

  senderName: { fontSize: 12, color: "#777777", marginBottom: 4, marginLeft: 4 },

  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  mediaBubble: { padding: 4 },

  myBubble: { backgroundColor: "#333333", borderBottomRightRadius: 5 },
  otherBubble: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: "#E5E1DA",
  },

  messageText: { fontSize: 16, lineHeight: 21 },
  myMessageText: { color: "#FFFFFF" },
  otherMessageText: { color: "#222222" },

  mediaImage: { width: 200, height: 200, borderRadius: 14 },

  reactionPicker: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginTop: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: "#E5E1DA",
  },
  reactionPickerEmoji: { paddingHorizontal: 4 },
  reactionPickerEmojiText: { fontSize: 22 },

  reactionPillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  reactionPillRowMine: { justifyContent: "flex-end" },
  reactionPillRowOther: { justifyContent: "flex-start" },
  reactionPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E1DA",
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reactionPillActive: { backgroundColor: "#EFE9FF", borderColor: "#C9B8FF" },
  reactionPillText: { fontSize: 13, color: "#333333" },

  uploadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
  },
  uploadingText: { fontSize: 13, color: "#777777" },

  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: "#333333" },
  emptyText: { marginTop: 8, fontSize: 14, color: "#777777", textAlign: "center" },

  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E1DA",
  },

  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F7F4EF",
    alignItems: "center",
    justifyContent: "center",
  },
  attachButtonText: { fontSize: 22, color: "#333333", lineHeight: 24 },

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
  sendButtonDisabled: { opacity: 0.4 },
  sendText: { color: "#FFFFFF", fontWeight: "700" },

  title: { fontSize: 24, fontWeight: "700", color: "#222222", marginBottom: 10 },
  message: { fontSize: 16, color: "#777777", textAlign: "center", marginBottom: 20 },
  button: {
    backgroundColor: "#333333",
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 10,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", justifyContent: "flex-end" },
  attachMenu: {
    backgroundColor: "#FFFFFF",
    margin: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  attachOption: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E1DA",
  },
  attachOptionText: { fontSize: 16, color: "#222222" },

  gifModalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", justifyContent: "flex-end" },
  gifModalCard: {
    backgroundColor: "#F7F4EF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: "70%",
  },
  gifModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  gifModalTitle: { fontSize: 18, fontWeight: "700", color: "#222222" },
  gifModalClose: { fontSize: 15, color: "#777777" },

  gifSearchInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#222222",
    borderWidth: 1,
    borderColor: "#E5E1DA",
    marginBottom: 12,
  },
  gifLoadingWrap: { paddingVertical: 40, alignItems: "center" },
  gifEmptyText: { textAlign: "center", color: "#777777", paddingVertical: 30 },

  gifThumbWrap: { flex: 1 / 3, aspectRatio: 1, padding: 4 },
  gifThumb: { flex: 1, borderRadius: 10 },
});