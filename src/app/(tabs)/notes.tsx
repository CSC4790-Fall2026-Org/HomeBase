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
  Modal,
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
  // OPEN NEW NOTE
  // ----------------------------------------

  const openNewNote = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setModalVisible(true);
  };

  // ----------------------------------------
  // OPEN EDIT NOTE
  // ----------------------------------------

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
        await updateDoc(
            doc(db, "houses", houseId, "notes", editingNote.id),
            {
              title: title.trim() || "Untitled",
              content: content.trim(),
            }
        );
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

      Alert.alert(
          "Couldn't save note",
          error?.message || "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------
  // DELETE NOTE
  // ----------------------------------------

  const deleteNote = (note: Note) => {
    if (!houseId) return;

    Alert.alert(
        "Delete note?",
        `Are you sure you want to delete "${note.title}"?`,
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                await deleteDoc(
                    doc(db, "houses", houseId, "notes", note.id)
                );
              } catch (error: any) {
                console.error("DELETE NOTE ERROR:", error);

                Alert.alert(
                    "Couldn't delete note",
                    error?.message || "Something went wrong."
                );
              }
            },
          },
        ]
    );
  };

  // ----------------------------------------
  // LOADING SCREEN
  // ----------------------------------------

  if (loading) {
    return (
        <View style={styles.center}>
          <ActivityIndicator
              size="large"
              color="#7566D9"
          />
        </View>
    );
  }

  // ----------------------------------------
  // NO HOUSE
  // ----------------------------------------

  if (!houseId) {
    return (
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>✎</Text>
          </View>

          <Text style={styles.emptyTitle}>
            No house yet
          </Text>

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
          <View>
            <Text style={styles.title}>
              Shared Notes
            </Text>

            <Text style={styles.subtitle}>
              Keep your home organized
            </Text>
          </View>

          <Pressable
              style={styles.addButton}
              onPress={openNewNote}
          >
            <Text style={styles.addButtonText}>
              +
            </Text>
          </Pressable>
        </View>

        {/* NOTES */}
        {notes.length === 0 ? (
            <View style={styles.emptyContainer}>

              <View style={styles.emptyIcon}>
                <Text style={styles.emptyIconText}>
                  ✎
                </Text>
              </View>

              <Text style={styles.emptyTitle}>
                No notes yet
              </Text>

              <Text style={styles.emptyText}>
                Add a note for everyone in your house to see.
              </Text>

              <Pressable
                  style={styles.createButton}
                  onPress={openNewNote}
              >
                <Text style={styles.createButtonText}>
                  Create a Note
                </Text>
              </Pressable>

            </View>
        ) : (
            <FlatList
                data={notes}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                    <Pressable
                        style={({ pressed }) => [
                          styles.noteCard,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => openEditNote(item)}
                        onLongPress={() => deleteNote(item)}
                    >

                      <View style={styles.noteHeader}>

                        <View style={styles.noteTitleRow}>
                          <View style={styles.noteIcon}>
                            <Text style={styles.noteIconText}>
                              ✎
                            </Text>
                          </View>

                          <Text
                              style={styles.noteTitle}
                              numberOfLines={1}
                          >
                            {item.title}
                          </Text>
                        </View>

                        <Text style={styles.editHint}>
                          Edit
                        </Text>

                      </View>

                      {item.content ? (
                          <Text
                              style={styles.noteContent}
                              numberOfLines={5}
                          >
                            {item.content}
                          </Text>
                      ) : null}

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
          <View style={styles.modalContainer}>

            {/* MODAL HEADER */}
            <View style={styles.modalHeader}>

              <Pressable
                  onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </Pressable>

              <Text style={styles.modalTitle}>
                {editingNote ? "Edit Note" : "New Note"}
              </Text>

              <Pressable
                  onPress={saveNote}
                  disabled={saving}
              >
                {saving ? (
                    <ActivityIndicator
                        color="#7566D9"
                    />
                ) : (
                    <Text style={styles.saveText}>
                      Save
                    </Text>
                )}
              </Pressable>

            </View>

            {/* TITLE */}
            <TextInput
                style={styles.titleInput}
                placeholder="Title"
                placeholderTextColor="#9AA0AD"
                value={title}
                onChangeText={setTitle}
                autoFocus={!editingNote}
            />

            {/* CONTENT */}
            <TextInput
                style={styles.contentInput}
                placeholder="Write something..."
                placeholderTextColor="#9AA0AD"
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
            />

            {/* DELETE */}
            {editingNote && (
                <Pressable
                    style={styles.deleteButton}
                    onPress={() => {
                      setModalVisible(false);
                      deleteNote(editingNote);
                    }}
                >
                  <Text style={styles.deleteButtonText}>
                    Delete Note
                  </Text>
                </Pressable>
            )}

          </View>
        </Modal>

      </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({

  // ----------------------------------------
  // MAIN SCREEN
  // ----------------------------------------

  container: {
    flex: 1,
    backgroundColor: "#F7F8FC",
    paddingTop: 55,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FC",
    padding: 28,
  },

  // ----------------------------------------
  // HEADER
  // ----------------------------------------

  header: {
    paddingHorizontal: 24,
    marginBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#102D55",
    letterSpacing: -0.5,
  },

  subtitle: {
    fontSize: 14,
    color: "#7A8190",
    marginTop: 5,
  },

  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#7566D9",
    alignItems: "center",
    justifyContent: "center",

    shadowColor: "#7566D9",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 7,
    elevation: 5,
  },

  addButtonText: {
    color: "#FFFFFF",
    fontSize: 29,
    fontWeight: "300",
    lineHeight: 32,
  },

  // ----------------------------------------
  // NOTES LIST
  // ----------------------------------------

  list: {
    paddingHorizontal: 20,
    paddingBottom: 35,
  },

  noteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,

    borderWidth: 1,
    borderColor: "#ECECF3",

    shadowColor: "#1A2340",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },

  noteHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },

  noteTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 10,
  },

  noteIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#F0EDFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  noteIconText: {
    color: "#7566D9",
    fontSize: 17,
  },

  noteTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: "#17233C",
  },

  editHint: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7566D9",
  },

  noteContent: {
    fontSize: 14.5,
    color: "#697386",
    lineHeight: 21,
    marginLeft: 45,
  },

  pressed: {
    opacity: 0.75,
  },

  // ----------------------------------------
  // EMPTY STATE
  // ----------------------------------------

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 80,
  },

  emptyIcon: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: "#F0EDFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  emptyIconText: {
    fontSize: 34,
    color: "#7566D9",
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#17233C",
    textAlign: "center",
    marginBottom: 8,
  },

  emptyText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: "#7A8190",
    textAlign: "center",
    maxWidth: 300,
  },

  createButton: {
    marginTop: 22,
    backgroundColor: "#7566D9",
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",

    shadowColor: "#7566D9",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },

  createButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  // ----------------------------------------
  // MODAL
  // ----------------------------------------

  modalContainer: {
    flex: 1,
    backgroundColor: "#F7F8FC",
    paddingTop: 20,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#E8E9F0",
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#17233C",
  },

  cancelText: {
    color: "#7A8190",
    fontSize: 16,
    fontWeight: "500",
  },

  saveText: {
    color: "#7566D9",
    fontSize: 16,
    fontWeight: "700",
  },

  titleInput: {
    margin: 20,
    marginBottom: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 17,
    height: 56,
    fontSize: 19,
    fontWeight: "600",
    color: "#17233C",

    borderWidth: 1,
    borderColor: "#ECECF3",
  },

  contentInput: {
    marginHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    minHeight: 220,
    fontSize: 16,
    lineHeight: 24,
    color: "#17233C",

    borderWidth: 1,
    borderColor: "#ECECF3",
  },

  deleteButton: {
    margin: 20,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#F0CACA",
    backgroundColor: "#FFF7F7",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButtonText: {
    color: "#C65353",
    fontSize: 15,
    fontWeight: "600",
  },
});