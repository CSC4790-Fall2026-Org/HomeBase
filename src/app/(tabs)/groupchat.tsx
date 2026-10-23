import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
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
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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

// Theme tokens matched to the rest of the app
const COLORS = {
  background: "#FFFBF7",
  card: "#FFFFFF",
  title: "#4A4458",
  subtitle: "#8A8398",
  muted: "#8A8398",
  lavender: "#E3D9FF",
  lavenderText: "#4A4458",
  accent: "#8A8398",
  skyBlue: "#D6ECFF",
  skyBlueText: "#4A4458",
  badgeBg: "#FFD9E8",
  badgeText: "#4A4458",
  chip: "#F3F1F7",
  border: "#EEE9F5",
  mint: "#D4F5E0",
};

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
          <ActivityIndicator size="large" color={COLORS.accent} />
        </SafeAreaView>
    );
  }

  if (!user) {
    return (
        <SafeAreaView style={styles.center}>
          <Text style={styles.emptyTitle}>Sign in to chat</Text>
          <Text style={styles.message}>Please sign in to use Group Chat.</Text>
          <Pressable
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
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
          <Text style={styles.emptyTitle}>No house yet</Text>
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
            <Text style={styles.headerTitle}>Group Chat</Text>
            <Text style={styles.headerSubtitle}>
              Talk with everyone in your house
            </Text>
          </View>

          <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messages}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isMine = item.senderId === user.uid;
                const reactionEntries = Object.entries(item.reactions || {}).filter(
                    ([, uids]) => uids && uids.length > 0
                );
                const showingReactionBar = activeReactionMessageId === item.id;

                return (
                    <View
                        style={[
                          styles.messageRow,
                          isMine ? styles.myRow : styles.otherRow,
                        ]}
                    >
                      {!isMine && (
                          <Text style={styles.senderName}>{item.senderName}</Text>
                      )}

                      <Pressable
                          onLongPress={() =>
                              setActiveReactionMessageId(
                                  showingReactionBar ? null : item.id
                              )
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
                                    isMine
                                        ? styles.myMessageText
                                        : styles.otherMessageText,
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
                                  <Text style={styles.reactionPickerEmojiText}>
                                    {emoji}
                                  </Text>
                                </Pressable>
                            ))}
                          </View>
                      )}

                      {reactionEntries.length > 0 && (
                          <View
                              style={[
                                styles.reactionPillRow,
                                isMine
                                    ? styles.reactionPillRowMine
                                    : styles.reactionPillRowOther,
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
                                    <Text
                                        style={[
                                          styles.reactionPillText,
                                          reactedByMe && styles.reactionPillTextActive,
                                        ]}
                                    >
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
                <ActivityIndicator size="small" color={COLORS.accent} />
                <Text style={styles.uploadingText}>Sending photo...</Text>
              </View>
          )}

          <View style={styles.inputRow}>
            <Pressable
                style={({ pressed }) => [
                  styles.attachButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => setAttachMenuVisible(true)}
            >
              <Text style={styles.attachButtonText}>+</Text>
            </Pressable>

            <TextInput
                style={styles.input}
                value={text}
                onChangeText={setText}
                placeholder="Message your house..."
                placeholderTextColor={COLORS.muted}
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
                <View
                    style={[
                      styles.attachIconWrap,
                      { backgroundColor: COLORS.skyBlue },
                    ]}
                >
                  <Text style={styles.attachIcon}>📷</Text>
                </View>
                <Text style={styles.attachOptionText}>Photo from camera roll</Text>
              </Pressable>

              <Pressable
                  style={styles.attachOption}
                  onPress={() => {
                    setAttachMenuVisible(false);
                    setGifPickerVisible(true);
                    fetchGifs("");
                  }}
              >
                <View
                    style={[
                      styles.attachIconWrap,
                      { backgroundColor: COLORS.lavender },
                    ]}
                >
                  <Text style={styles.attachIcon}>🎞️</Text>
                </View>
                <Text style={styles.attachOptionText}>Send a GIF</Text>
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
                    style={({ pressed }) => [
                      styles.gifCloseButton,
                      pressed && styles.pressed,
                    ]}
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
                  placeholderTextColor={COLORS.muted}
              />

              {gifLoading ? (
                  <View style={styles.gifLoadingWrap}>
                    <ActivityIndicator size="small" color={COLORS.accent} />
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
  container: { flex: 1, backgroundColor: COLORS.background },
  keyboard: { flex: 1 },

  pressed: { opacity: 0.75 },

  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },

  // HEADER
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: "700",
    color: COLORS.title,
  },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.subtitle,
  },

  // MESSAGES
  messages: { padding: 20, paddingBottom: 20, flexGrow: 1 },

  messageRow: { marginBottom: 14, maxWidth: "82%" },
  myRow: { alignSelf: "flex-end", alignItems: "flex-end" },
  otherRow: { alignSelf: "flex-start", alignItems: "flex-start" },

  senderName: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.subtitle,
    marginBottom: 5,
    marginLeft: 8,
  },

  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  mediaBubble: { padding: 5 },

  myBubble: {
    backgroundColor: COLORS.lavender,
    borderBottomRightRadius: 6,
  },
  otherBubble: {
    backgroundColor: COLORS.card,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  messageText: { fontSize: 16, lineHeight: 22 },
  myMessageText: { color: COLORS.lavenderText },
  otherMessageText: { color: COLORS.title },

  mediaImage: { width: 220, height: 220, borderRadius: 16 },

  // REACTIONS
  reactionPicker: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reactionPickerEmoji: { paddingHorizontal: 4 },
  reactionPickerEmojiText: { fontSize: 24 },

  reactionPillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  reactionPillRowMine: { justifyContent: "flex-end" },
  reactionPillRowOther: { justifyContent: "flex-start" },
  reactionPill: {
    backgroundColor: COLORS.chip,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E3E0EA",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  reactionPillActive: {
    backgroundColor: COLORS.badgeBg,
    borderColor: COLORS.badgeBg,
  },
  reactionPillText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.subtitle,
  },
  reactionPillTextActive: { color: COLORS.title },

  uploadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  uploadingText: { fontSize: 14, color: COLORS.subtitle },

  // EMPTY STATES
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.title,
    textAlign: "center",
  },
  emptyText: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.subtitle,
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.subtitle,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 22,
  },
  button: {
    backgroundColor: COLORS.lavender,
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 15,
  },
  buttonText: {
    color: COLORS.lavenderText,
    fontWeight: "700",
    fontSize: 15,
  },

  // INPUT BAR
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: COLORS.background,
  },

  attachButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.skyBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  attachButtonText: {
    fontSize: 26,
    fontWeight: "600",
    color: COLORS.skyBlueText,
    lineHeight: 28,
  },

  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 16,
    color: COLORS.title,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  sendButton: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    backgroundColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: { opacity: 0.6 },
  sendText: {
    color: COLORS.title,
    fontWeight: "700",
    fontSize: 15,
  },

  // ATTACH MENU
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(74, 68, 88, 0.35)",
    justifyContent: "flex-end",
  },
  attachMenu: {
    backgroundColor: COLORS.background,
    margin: 16,
    borderRadius: 24,
    padding: 10,
  },
  attachOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  attachIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  attachIcon: { fontSize: 22 },
  attachOptionText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.title,
  },

  // GIF PICKER
  gifModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(74, 68, 88, 0.35)",
    justifyContent: "flex-end",
  },
  gifModalCard: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "70%",
  },
  gifModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  gifModalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
  },
  gifCloseButton: {
    backgroundColor: COLORS.chip,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  gifModalClose: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.subtitle,
  },

  gifSearchInput: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 16,
    color: COLORS.title,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gifLoadingWrap: { paddingVertical: 40, alignItems: "center" },
  gifEmptyText: {
    textAlign: "center",
    color: COLORS.subtitle,
    fontSize: 15,
    paddingVertical: 30,
  },

  gifThumbWrap: { flex: 1 / 3, aspectRatio: 1, padding: 4 },
  gifThumb: { flex: 1, borderRadius: 14 },
});