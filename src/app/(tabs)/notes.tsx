import React, { useState } from "react";
import {
    SafeAreaView,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    StatusBar,
    Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

type Note = {
    id: string;
    title: string;
    content: string;
    section: string;
};

type Section = string;

export default function NotesScreen() {
    // Sections can eventually come from Firebase
    const [sections, setSections] = useState<Section[]>([
        "General",
        "Apartment",
        "School",
    ]);

    const [activeSection, setActiveSection] = useState<Section>("General");

    const [notes, setNotes] = useState<Note[]>([]);

    const [newTitle, setNewTitle] = useState("");
    const [newContent, setNewContent] = useState("");

    // Add a new note
    const addNote = () => {
        if (newTitle.trim() === "" && newContent.trim() === "") return;

        const note: Note = {
            id: Date.now().toString(),
            title: newTitle.trim() || "Untitled Note",
            content: newContent.trim(),
            section: activeSection,
        };

        setNotes([...notes, note]);
        setNewTitle("");
        setNewContent("");
    };

    // Delete a note
    const deleteNote = (id: string) => {
        setNotes(notes.filter((note) => note.id !== id));
    };

    // Add a new section
    const addSection = () => {
        Alert.prompt(
            "New Section",
            "Enter a name for your new section:",
            (sectionName) => {
                if (!sectionName || sectionName.trim() === "") return;

                const trimmedName = sectionName.trim();

                if (sections.includes(trimmedName)) {
                    Alert.alert(
                        "Section already exists",
                        "Please choose a different section name."
                    );
                    return;
                }

                setSections([...sections, trimmedName]);
                setActiveSection(trimmedName);
            }
        );
    };

    // Only show notes from the selected section
    const sectionNotes = notes.filter(
        (note) => note.section === activeSection
    );

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="dark-content" />

            <View style={styles.container}>

                {/* HEADER */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <TouchableOpacity
                            style={styles.backButton}
                            onPress={() => router.back()}
                        >
                            <Ionicons
                                name="chevron-back"
                                size={25}
                                color="#214F86"
                            />
                        </TouchableOpacity>

                        <Text style={styles.title}>Shared Notes</Text>
                    </View>

                    <TouchableOpacity
                        style={styles.headerAddButton}
                        onPress={addNote}
                    >
                        <Ionicons
                            name="add"
                            size={27}
                            color="#214F86"
                        />
                    </TouchableOpacity>
                </View>

                {/* SECTION TABS */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionLabel}>Sections</Text>

                    <TouchableOpacity
                        style={styles.addSectionButton}
                        onPress={addSection}
                    >
                        <Ionicons
                            name="add-circle-outline"
                            size={21}
                            color="#4C956C"
                        />
                        <Text style={styles.addSectionText}>
                            Add
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.tabsContainer}>
                    <FlatList
                        horizontal
                        data={sections}
                        keyExtractor={(section) => section}
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.tabsContent}
                        renderItem={({ item: section }) => (
                            <TouchableOpacity
                                style={[
                                    styles.tab,
                                    activeSection === section &&
                                    styles.activeTab,
                                ]}
                                onPress={() =>
                                    setActiveSection(section)
                                }
                            >
                                <Text
                                    style={[
                                        styles.tabText,
                                        activeSection === section &&
                                        styles.activeTabText,
                                    ]}
                                >
                                    {section}
                                </Text>
                            </TouchableOpacity>
                        )}
                    />
                </View>

                {/* NOTES */}
                {sectionNotes.length === 0 ? (
                    <View style={styles.emptyState}>
                        <View style={styles.emptyIconContainer}>
                            <Ionicons
                                name="document-text-outline"
                                size={30}
                                color="#2465B1"
                            />
                        </View>

                        <Text style={styles.emptyTitle}>
                            No notes yet
                        </Text>

                        <Text style={styles.emptySubtitle}>
                            Add a shared note for your roommates
                            to see in {activeSection}.
                        </Text>
                    </View>
                ) : (
                    <FlatList
                        data={sectionNotes}
                        keyExtractor={(item) => item.id}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.list}
                        renderItem={({ item }) => (
                            <View style={styles.noteCard}>

                                {/* NOTE ICON */}
                                <View style={styles.noteIcon}>
                                    <Ionicons
                                        name="document-text-outline"
                                        size={20}
                                        color="#2465B1"
                                    />
                                </View>

                                {/* NOTE CONTENT */}
                                <View style={styles.noteInfo}>
                                    <Text style={styles.noteTitle}>
                                        {item.title}
                                    </Text>

                                    {item.content.length > 0 && (
                                        <Text
                                            style={styles.noteContent}
                                            numberOfLines={3}
                                        >
                                            {item.content}
                                        </Text>
                                    )}
                                </View>

                                {/* DELETE */}
                                <TouchableOpacity
                                    style={styles.deleteButton}
                                    onPress={() =>
                                        deleteNote(item.id)
                                    }
                                >
                                    <Ionicons
                                        name="ellipsis-horizontal"
                                        size={20}
                                        color="#A0AAB5"
                                    />
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                )}

                {/* ADD NOTE BAR */}
                <View style={styles.addNoteContainer}>
                    <View style={styles.addNoteInput}>

                        <TextInput
                            placeholder="Note title..."
                            placeholderTextColor="#8B9AAA"
                            value={newTitle}
                            onChangeText={setNewTitle}
                            style={styles.titleInput}
                        />

                        <TextInput
                            placeholder="Write something..."
                            placeholderTextColor="#8B9AAA"
                            value={newContent}
                            onChangeText={setNewContent}
                            style={styles.contentInput}
                            onSubmitEditing={addNote}
                        />

                    </View>

                    <TouchableOpacity
                        style={styles.addCircle}
                        onPress={addNote}
                    >
                        <Ionicons
                            name="add"
                            size={25}
                            color="#FFFFFF"
                        />
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: "#F8FBFF",
    },

    container: {
        flex: 1,
        backgroundColor: "#F8FBFF",
    },

    /* HEADER */

    header: {
        height: 65,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 18,
        backgroundColor: "#F8FBFF",
    },

    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
    },

    backButton: {
        marginRight: 8,
    },

    title: {
        fontSize: 20,
        fontWeight: "700",
        color: "#173E70",
    },

    headerAddButton: {
        padding: 5,
    },

    /* SECTION HEADER */

    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        marginTop: 2,
        marginBottom: 7,
    },

    sectionLabel: {
        fontSize: 13,
        fontWeight: "700",
        color: "#6C8096",
        textTransform: "uppercase",
        letterSpacing: 0.6,
    },

    addSectionButton: {
        flexDirection: "row",
        alignItems: "center",
    },

    addSectionText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#4C956C",
        marginLeft: 4,
    },

    /* TABS */

    tabsContainer: {
        backgroundColor: "#FFFFFF",
        marginHorizontal: 18,
        marginBottom: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#E5ECF4",

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.06,
        shadowRadius: 5,
        shadowOffset: {
            width: 0,
            height: 2,
        },
        elevation: 1,
    },

    tabsContent: {
        padding: 3,
    },

    tab: {
        height: 38,
        paddingHorizontal: 18,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 13,
        marginRight: 2,
    },

    activeTab: {
        backgroundColor: "#2465B1",
    },

    tabText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#375879",
    },

    activeTabText: {
        color: "#FFFFFF",
    },

    /* EMPTY STATE */

    emptyState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 40,
        paddingBottom: 90,
    },

    emptyIconContainer: {
        width: 60,
        height: 60,
        borderRadius: 18,
        backgroundColor: "#E8F2FF",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },

    emptyTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#234B73",
        marginBottom: 4,
    },

    emptySubtitle: {
        fontSize: 13,
        color: "#71839A",
        textAlign: "center",
        lineHeight: 19,
    },

    /* LIST */

    list: {
        paddingHorizontal: 18,
        paddingTop: 8,
        paddingBottom: 125,
    },

    /* NOTE CARD */

    noteCard: {
        flexDirection: "row",
        backgroundColor: "#FFFFFF",
        borderRadius: 15,
        marginBottom: 9,
        padding: 13,
        minHeight: 78,
        borderWidth: 1,
        borderColor: "#E5ECF4",

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: {
            width: 0,
            height: 1,
        },
        elevation: 1,
    },

    noteIcon: {
        width: 39,
        height: 39,
        borderRadius: 12,
        backgroundColor: "#E8F2FF",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 11,
    },

    noteInfo: {
        flex: 1,
        paddingTop: 1,
    },

    noteTitle: {
        fontSize: 15,
        fontWeight: "700",
        color: "#2D5276",
        marginBottom: 4,
    },

    noteContent: {
        fontSize: 13,
        color: "#71839A",
        lineHeight: 18,
    },

    deleteButton: {
        width: 28,
        alignItems: "center",
        justifyContent: "center",
    },

    /* ADD NOTE */

    addNoteContainer: {
        position: "absolute",
        bottom: 15,
        left: 18,
        right: 18,
        flexDirection: "row",
        alignItems: "center",
    },

    addNoteInput: {
        flex: 1,
        minHeight: 62,
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        paddingHorizontal: 17,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: "#E5ECF4",

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.06,
        shadowRadius: 5,
        shadowOffset: {
            width: 0,
            height: 2,
        },
        elevation: 1,
    },

    titleInput: {
        height: 25,
        fontSize: 14,
        fontWeight: "600",
        color: "#2D5276",
    },

    contentInput: {
        height: 27,
        fontSize: 13,
        color: "#2D5276",
    },

    addCircle: {
        width: 43,
        height: 43,
        borderRadius: 22,
        backgroundColor: "#2465B1",
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 8,

        shadowColor: "#7A9AB8",
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: {
            width: 0,
            height: 3,
        },
        elevation: 2,
    },
});