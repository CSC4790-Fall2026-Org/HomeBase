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

  // Get the user's house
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

  // Listen to shared notes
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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shared Notes</Text>
          <Text style={styles.subtitle}>
            Keep important things in one place.
          </Text>
        </View>

        <Pressable style={styles.addButton} onPress={openNewNote}>
          <Text style={styles.addButtonText}>+</Text>
        </Pressable>
      </View>

      {notes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>✎</Text>
          </View>

          <Text style={styles.emptyTitle}>No notes yet</Text>

          <Text style={styles.emptyText}>
            Add a note for everyone in your house to see.
          </Text>

          <Pressable style={styles.createButton} onPress={openNewNote}>
            <Text style={styles.createButtonText}>Create a Note</Text>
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
                <Text style={styles.noteTitle} numberOfLines={1}>
                  {item.title}
                </Text>

                <Text style={styles.editHint}>Edit</Text>
              </View>

              {item.content ? (
                <Text style={styles.noteContent} numberOfLines={5}>
                  {item.content}
                </Text>
              ) : null}
            </Pressable>
          )}
        />
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setModalVisible(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Text style={styles.modalTitle}>
              {editingNote ? "Edit Note" : "New Note"}
            </Text>

            <Pressable onPress={saveNote} disabled={saving}>
              {saving ? (
                <ActivityIndicator />
              ) : (
                <Text style={styles.saveText}>Save</Text>
              )}
            </Pressable>
          </View>

          <TextInput
            style={styles.titleInput}
            placeholder="Title"
            placeholderTextColor="#999"
            value={title}
            onChangeText={setTitle}
            autoFocus={!editingNote}
          />

          <TextInput
            style={styles.contentInput}
            placeholder="Write something..."
            placeholderTextColor="#999"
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
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F5",
    paddingTop: 70,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7F5",
    padding: 28,
  },

  header: {
    paddingHorizontal: 24,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#111",
  },

  subtitle: {
    fontSize: 15,
    color: "#777",
    marginTop: 5,
  },

  addButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonText: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "300",
    lineHeight: 32,
  },

  list: {
    paddingHorizontal: 24,
    paddingBottom: 30,
  },

  noteCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EAEAE7",
  },

  noteHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  noteTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: "700",
    color: "#111",
    marginRight: 10,
  },

  editHint: {
    fontSize: 13,
    color: "#999",
  },

  noteContent: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22,
  },

  pressed: {
    opacity: 0.7,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 80,
  },

  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#EAEAE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  emptyIconText: {
    fontSize: 34,
    color: "#555",
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111",
    textAlign: "center",
    marginBottom: 8,
  },

  emptyText: {
    fontSize: 15,
    lineHeight: 22,
    color: "#777",
    textAlign: "center",
    maxWidth: 300,
  },

  createButton: {
    marginTop: 22,
    backgroundColor: "#111",
    paddingHorizontal: 22,
    height: 48,
    borderRadius: 13,
    justifyContent: "center",
  },

  createButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },

  modalContainer: {
    flex: 1,
    backgroundColor: "#F7F7F5",
    paddingTop: 20,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E2",
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111",
  },

  cancelText: {
    color: "#666",
    fontSize: 16,
  },

  saveText: {
    color: "#111",
    fontSize: 16,
    fontWeight: "700",
  },

  titleInput: {
    margin: 20,
    marginBottom: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 54,
    fontSize: 20,
    fontWeight: "600",
    color: "#111",
  },

  contentInput: {
    marginHorizontal: 20,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    minHeight: 220,
    fontSize: 16,
    lineHeight: 24,
    color: "#111",
  },

  deleteButton: {
    margin: 20,
    height: 50,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E0CFCF",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButtonText: {
    color: "#B33",
    fontSize: 15,
    fontWeight: "600",
  },
});