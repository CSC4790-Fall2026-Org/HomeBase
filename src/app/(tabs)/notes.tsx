import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type Note = {
  id: string;
  title: string;
  content: string;
  createdBy: string;
  createdAt?: any;
};

// Theme tokens matched to the Expenses / Chores screens
// Theme tokens matched to the Expenses page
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

const formatDate = (timestamp?: any) => {
  const date = timestamp?.toDate?.();
  if (!date) return "Just now";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function NotesScreen() {
  const { user } = useAuth();

  const [notes, setNotes] = useState<Note[]>([]);
  const [houseId, setHouseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  // ----------------------------------------
  // GET THE USER'S HOUSE
  // ----------------------------------------

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
        doc(db, "users", user.uid),
        (snapshot) => {
          const data = snapshot.data();
          setHouseId(data?.houseId || null);
        },
        (error) => {
          console.error("USER LISTENER ERROR:", error);
          setLoading(false);
        }
    );

    return unsubscribe;
  }, [user]);

  // ----------------------------------------
  // LISTEN TO SHARED NOTES
  // ----------------------------------------

  useEffect(() => {
    if (!houseId) {
      setNotes([]);
      setLoading(false);
      return;
    }

    const notesQuery = query(
        collection(db, "houses", houseId, "notes"),
        orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
        notesQuery,
        (snapshot) => {
          const noteList: Note[] = snapshot.docs.map((noteDoc) => ({
            id: noteDoc.id,
            ...(noteDoc.data() as Omit<Note, "id">),
          }));

          setNotes(noteList);
          setLoading(false);
        },
        (error) => {
          console.error("NOTES LISTENER ERROR:", error);
          setLoading(false);
        }
    );

    return unsubscribe;
  }, [houseId]);

  // ----------------------------------------
  // OPEN NEW / EDIT NOTE
  // ----------------------------------------

  const openNewNote = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setModalVisible(true);
  };

  const openEditNote = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setModalVisible(true);
  };

  // ----------------------------------------
  // SAVE NOTE
  // ----------------------------------------

  const saveNote = async () => {
    if (!houseId || !user) return;

    if (!title.trim() && !content.trim()) {
      Alert.alert("Empty note", "Please add a title or some text.");
      return;
    }

    try {
      setSaving(true);

      if (editingNote) {
        await updateDoc(doc(db, "houses", houseId, "notes", editingNote.id), {
          title: title.trim() || "Untitled",
          content: content.trim(),
        });
      } else {
        await addDoc(collection(db, "houses", houseId, "notes"), {
          title: title.trim() || "Untitled",
          content: content.trim(),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      setModalVisible(false);
      setTitle("");
      setContent("");
      setEditingNote(null);
    } catch (error: any) {
      console.error("SAVE NOTE ERROR:", error);
      Alert.alert("Couldn't save note", error?.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------
  // DELETE NOTE
  // ----------------------------------------

  const deleteNote = (note: Note) => {
    if (!houseId) return;

    Alert.alert("Delete note?", `Are you sure you want to delete "${note.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteDoc(doc(db, "houses", houseId, "notes", note.id));
          } catch (error: any) {
            console.error("DELETE NOTE ERROR:", error);
            Alert.alert(
                "Couldn't delete note",
                error?.message || "Something went wrong."
            );
          }
        },
      },
    ]);
  };

  // ----------------------------------------
  // LOADING / NO HOUSE
  // ----------------------------------------

  if (loading) {
    return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.accent} />
        </View>
    );
  }

  if (!houseId) {
    return (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No house yet</Text>
          <Text style={styles.emptyText}>
            Join or create a house to start sharing notes.
          </Text>
        </View>
    );
  }

  // ----------------------------------------
  // MAIN SCREEN
  // ----------------------------------------

  return (
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Notes</Text>
            <Text style={styles.subtitle}>Keep your home organized</Text>
          </View>

          <Pressable
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
              onPress={openNewNote}
          >
            <Text style={styles.addButtonPlus}>+</Text>
            <Text style={styles.addButtonText}>Add Note</Text>
          </Pressable>
        </View>

        {notes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No notes yet</Text>
              <Text style={styles.emptyText}>
                Add a note for everyone in your house to see.
              </Text>
            </View>
        ) : (
            <FlatList
                data={notes}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                  <View style={styles.sectionRow}>
                    <Text style={styles.sectionTitle}>All Notes</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{notes.length}</Text>
                    </View>
                  </View>
                }
                renderItem={({ item }) => (
                    <Pressable
                        style={({ pressed }) => [styles.noteCard, pressed && styles.pressed]}
                        onPress={() => openEditNote(item)}
                    >
                      <View style={styles.noteTop}>
                        <View style={styles.noteTextWrap}>
                          <Text style={styles.noteTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          {item.content ? (
                              <Text style={styles.noteContent} numberOfLines={4}>
                                {item.content}
                              </Text>
                          ) : null}
                        </View>

                        <Pressable
                            style={({ pressed }) => [
                              styles.editPill,
                              pressed && styles.pressed,
                            ]}
                            onPress={() => openEditNote(item)}
                        >
                          <Text style={styles.editPillText}>Edit</Text>
                        </Pressable>
                      </View>

                      <Pressable onPress={() => deleteNote(item)} hitSlop={8}>
                        <Text style={styles.deleteLink}>Delete note</Text>
                      </Pressable>

                      <Text style={styles.noteDate}>Added {formatDate(item.createdAt)}</Text>
                    </Pressable>
                )}
            />
        )}

        {/* NEW / EDIT NOTE MODAL */}
        <Modal
            visible={modalVisible}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={() => setModalVisible(false)}
        >
          <KeyboardAvoidingView
              style={styles.modalContainer}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>

              <Text style={styles.modalTitle}>
                {editingNote ? "Edit Note" : "New Note"}
              </Text>

              <Pressable onPress={saveNote} disabled={saving}>
                {saving ? (
                    <ActivityIndicator color={COLORS.accent} />
                ) : (
                    <Text style={styles.saveText}>Save</Text>
                )}
              </Pressable>
            </View>

            <TextInput
                style={styles.titleInput}
                placeholder="Title"
                placeholderTextColor={COLORS.muted}
                value={title}
                onChangeText={setTitle}
                autoFocus={!editingNote}
            />

            <TextInput
                style={styles.contentInput}
                placeholder="Write something..."
                placeholderTextColor={COLORS.muted}
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
            />

            {editingNote && (
                <Pressable
                    style={styles.deleteButton}
                    onPress={() => {
                      setModalVisible(false);
                      deleteNote(editingNote);
                    }}
                >
                  <Text style={styles.deleteButtonText}>Delete Note</Text>
                </Pressable>
            )}
          </KeyboardAvoidingView>
        </Modal>
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 70,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    padding: 28,
  },

  // HEADER
  header: {
    paddingHorizontal: 20,
    marginBottom: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerText: {
    flex: 1,
    paddingRight: 12,
  },

  title: {
    fontSize: 30,
    fontWeight: "700",
    color: COLORS.title,
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.subtitle,
    marginTop: 4,
  },

  addButton: {
    backgroundColor: COLORS.lavender,
    minWidth: 118,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonPlus: {
    fontSize: 22,
    lineHeight: 23,
    color: COLORS.lavenderText,
  },

  addButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.lavenderText,
  },

  // SECTION HEADER
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: COLORS.title,
  },

  badge: {
    minWidth: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: COLORS.badgeBg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginLeft: 9,
  },

  badgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.badgeText,
  },

  // NOTE LIST
  list: {
    paddingHorizontal: 20,
    paddingBottom: 140, // clears the floating settings button
  },

  noteCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
  },

  noteTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  noteTextWrap: {
    flex: 1,
    paddingRight: 12,
  },

  noteTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.title,
  },

  noteContent: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.body,
    marginTop: 6,
  },

  editPill: {
    backgroundColor: COLORS.skyBlue,
    borderRadius: 13,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },

  editPillText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.skyBlueText,
  },

  deleteLink: {
    fontSize: 12,
    fontWeight: "600",
    color: "#E8738A",
    marginBottom: 10,
  },

  noteDate: {
    fontSize: 12,
    color: COLORS.muted,
  },

  pressed: {
    opacity: 0.75,
  },

  // EMPTY STATE
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 120,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.title,
    textAlign: "center",
    marginBottom: 8,
  },

  emptyText: {
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.subtitle,
    textAlign: "center",
    maxWidth: 300,
  },

  // MODAL
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 20,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 18,
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.title,
  },

  cancelText: {
    color: COLORS.subtitle,
    fontSize: 15,
  },

  saveText: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: "700",
  },

  titleInput: {
    marginHorizontal: 20,
    marginTop: 6,
    marginBottom: 12,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 54,
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.title,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  contentInput: {
    marginHorizontal: 20,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    minHeight: 220,
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.title,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  deleteButton: {
    margin: 20,
    height: 52,
    borderRadius: 13,
    backgroundColor: COLORS.badgeBg,
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButtonText: {
    color: COLORS.badgeText,
    fontSize: 15,
    fontWeight: "700",
  },
});
