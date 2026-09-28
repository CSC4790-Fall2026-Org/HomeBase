import { router } from "expo-router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Calendar, CalendarProvider, WeekCalendar } from "react-native-calendars";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

type Roommate = {
  id: string;
  name: string;
  color: string;
};

type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  roommateId: string;
};

type ViewMode = "month" | "week" | "day";

// Assigned to members in join order so colors stay stable.
const PALETTE = ["#F4A6C1", "#A8D8EA", "#F6D98B", "#B7E4C7", "#D7B9F2", "#F2B79F"];

// Alert.alert is a no-op on Expo web, so confirmations need a web-aware shim.
function confirmAction(message: string): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(message));
  }

  return new Promise((resolve) => {
    Alert.alert(
      "Are you sure?",
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "Delete", style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

function formatDayLabel(dateString: string) {
  const d = new Date(`${dateString}T00:00:00`);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function CalendarScreen() {
  const { user } = useAuth();

  const today = new Date().toISOString().split("T")[0];

  const [houseId, setHouseId] = useState<string | null>(null);
  const [loadingHouse, setLoadingHouse] = useState(true);

  const [roommates, setRoommates] = useState<Roommate[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<ViewMode>("month");

  const [modalVisible, setModalVisible] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [saving, setSaving] = useState(false);

  // Find the user's house (same pattern as ChatScreen)
  useEffect(() => {
    const loadHouse = async () => {
      if (!user) {
        setLoadingHouse(false);
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        const data = userDoc.data();
        setHouseId(data?.houseId ?? null);
      } catch (error) {
        console.error("LOAD HOUSE ERROR:", error);
      } finally {
        setLoadingHouse(false);
      }
    };

    loadHouse();
  }, [user]);

  // Live list of house members -> roommates with assigned colors
  useEffect(() => {
    if (!houseId) {
      setRoommates([]);
      return;
    }

    const membersQuery = query(
      collection(db, "houses", houseId, "members"),
      orderBy("joinedAt", "asc")
    );

    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        const members: Roommate[] = snapshot.docs.map((memberDoc, index) => {
          const data = memberDoc.data();
          return {
            id: memberDoc.id,
            name: data.name || data.email?.split("@")[0] || "Member",
            color: PALETTE[index % PALETTE.length],
          };
        });

        setRoommates(members);
      },
      (error) => {
        console.error("MEMBERS LISTENER ERROR:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  // Live list of house events
  useEffect(() => {
    if (!houseId) {
      setEvents([]);
      return;
    }

    const eventsQuery = query(
      collection(db, "houses", houseId, "events"),
      orderBy("date", "asc")
    );

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const houseEvents: CalendarEvent[] = snapshot.docs.map((eventDoc) => ({
          id: eventDoc.id,
          ...(eventDoc.data() as Omit<CalendarEvent, "id">),
        }));

        setEvents(houseEvents);
      },
      (error) => {
        console.error("EVENTS LISTENER ERROR:", error);
      }
    );

    return unsubscribe;
  }, [houseId]);

  const addEvent = async () => {
    if (!user || !houseId || !newEventTitle.trim() || saving) {
      return;
    }

    try {
      setSaving(true);

      // roommateId is always the signed-in user's own id —
      // nobody can create an event "as" someone else.
      await addDoc(collection(db, "houses", houseId, "events"), {
        title: newEventTitle.trim(),
        date: selectedDate,
        roommateId: user.uid,
        createdAt: serverTimestamp(),
      });

      setNewEventTitle("");
      setModalVisible(false);
    } catch (error) {
      console.error("ADD EVENT ERROR:", error);
    } finally {
      setSaving(false);
    }
  };

  const deleteEvent = async (event: CalendarEvent) => {
    if (!houseId) {
      return;
    }

    const confirmed = await confirmAction(
      `Delete "${event.title}"? This can't be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await deleteDoc(doc(db, "houses", houseId, "events", event.id));
    } catch (error) {
      console.error("DELETE EVENT ERROR:", error);
    }
  };

  const shiftDay = (delta: number) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const selectedEvents = events.filter(
    (event) => event.date === selectedDate
  );

  const markedDates: Record<string, any> = {};

  events.forEach((event) => {
    const roommate = roommates.find(
      (roommate) => roommate.id === event.roommateId
    );

    if (!roommate) {
      return;
    }

    if (!markedDates[event.date]) {
      markedDates[event.date] = {
        marked: true,
        dots: [],
      };
    }

    markedDates[event.date].dots.push({
      key: event.id,
      color: roommate.color,
    });
  });

  markedDates[selectedDate] = {
    ...markedDates[selectedDate],
    selected: true,
    selectedColor: "#000000",
  };

  const calendarTheme = {
    todayTextColor: "#000000",
    arrowColor: "#000000",
    textDayFontWeight: "500" as const,
    textMonthFontWeight: "bold" as const,
    textDayHeaderFontWeight: "600" as const,
  };

  if (loadingHouse) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (!houseId) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>No House Yet</Text>
        <Text style={styles.emptyText}>
          Join or create a house before using the shared calendar.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <Text style={styles.title}>Shared Calendar</Text>

          <View style={styles.placeholder} />
        </View>

        <Text style={styles.subtitle}>
          Keep track of everyone's schedule
        </Text>

        <View style={styles.viewToggle}>
          {(["month", "week", "day"] as ViewMode[]).map((mode) => (
            <Pressable
              key={mode}
              style={[
                styles.viewToggleButton,
                viewMode === mode && styles.viewToggleButtonActive,
              ]}
              onPress={() => setViewMode(mode)}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  viewMode === mode && styles.viewToggleTextActive,
                ]}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.calendarContainer}>
          {viewMode === "month" && (
            <Calendar
              current={selectedDate}
              onDayPress={(day) => setSelectedDate(day.dateString)}
              markingType="multi-dot"
              markedDates={markedDates}
              theme={calendarTheme}
            />
          )}

          {viewMode === "week" && (
            <CalendarProvider
              date={selectedDate}
              onDateChanged={(date) => setSelectedDate(date)}
            >
              <WeekCalendar
                firstDay={0}
                markingType="multi-dot"
                markedDates={markedDates}
                theme={calendarTheme}
              />
            </CalendarProvider>
          )}

          {viewMode === "day" && (
            <View style={styles.dayNav}>
              <Pressable
                style={styles.dayNavArrow}
                onPress={() => shiftDay(-1)}
              >
                <Text style={styles.dayNavArrowText}>‹</Text>
              </Pressable>

              <Pressable onPress={() => setSelectedDate(today)}>
                <Text style={styles.dayNavLabel}>
                  {formatDayLabel(selectedDate)}
                </Text>
              </Pressable>

              <Pressable
                style={styles.dayNavArrow}
                onPress={() => shiftDay(1)}
              >
                <Text style={styles.dayNavArrowText}>›</Text>
              </Pressable>
            </View>
          )}
        </View>

        <Pressable
          style={styles.googleButton}
          onPress={() => alert("Google Calendar connection coming soon!")}
        >
          <Text style={styles.googleButtonText}>
            + Connect My Google Calendar
          </Text>
        </Pressable>

        <View style={styles.legendContainer}>
          <Text style={styles.sectionTitle}>Roommates</Text>

          <View style={styles.legend}>
            {roommates.map((roommate) => (
              <View key={roommate.id} style={styles.legendItem}>
                <View
                  style={[
                    styles.colorCircle,
                    { backgroundColor: roommate.color },
                  ]}
                />
                <Text style={styles.legendText}>{roommate.name}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.eventsContainer}>
          <Text style={styles.sectionTitle}>
            {selectedDate === today
              ? "Today's Events"
              : `Events on ${selectedDate}`}
          </Text>

          {selectedEvents.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No events scheduled</Text>
            </View>
          ) : (
            selectedEvents.map((event) => {
              const roommate = roommates.find(
                (roommate) => roommate.id === event.roommateId
              );

              if (!roommate) {
                return null;
              }

              const isMine = event.roommateId === user?.uid;

              return (
                <View
                  key={event.id}
                  style={[
                    styles.eventCard,
                    { borderLeftColor: roommate.color },
                  ]}
                >
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    <Text style={styles.eventRoommate}>
                      {roommate.name}
                    </Text>
                  </View>

                  <View style={styles.eventRight}>
                    <View
                      style={[
                        styles.eventColor,
                        { backgroundColor: roommate.color },
                      ]}
                    />

                    {isMine && (
                      <Pressable
                        style={styles.deleteButton}
                        onPress={() => deleteEvent(event)}
                        hitSlop={8}
                      >
                        <Text style={styles.deleteButtonText}>×</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>

        <Pressable
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.addButtonText}>+ Add Event</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>New Event</Text>
            <Text style={styles.modalSubtitle}>On {selectedDate}</Text>

            <TextInput
              value={newEventTitle}
              onChangeText={setNewEventTitle}
              placeholder="Event title"
              placeholderTextColor="#999"
              style={styles.modalInput}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => {
                  setModalVisible(false);
                  setNewEventTitle("");
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalSave,
                  (!newEventTitle.trim() || saving) &&
                    styles.modalSaveDisabled,
                ]}
                onPress={addEvent}
                disabled={!newEventTitle.trim() || saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  center: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  backButton: { width: 40, height: 40, justifyContent: "center" },
  backButtonText: { fontSize: 36, fontWeight: "300" },
  placeholder: { width: 40 },
  title: { fontSize: 26, fontWeight: "bold" },
  subtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 16,
  },
  viewToggle: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: "#F0F0EE",
    borderRadius: 10,
    padding: 4,
  },
  viewToggleButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  viewToggleButtonActive: {
    backgroundColor: "#000000",
  },
  viewToggleText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  viewToggleTextActive: {
    color: "#FFFFFF",
  },
  calendarContainer: {
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },
  dayNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 24,
    paddingHorizontal: 12,
  },
  dayNavArrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNavArrowText: { fontSize: 28, fontWeight: "300" },
  dayNavLabel: { fontSize: 16, fontWeight: "700" },
  googleButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#000000",
    marginHorizontal: 20,
    marginTop: 20,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  googleButtonText: { color: "#000000", fontSize: 15, fontWeight: "600" },
  legendContainer: { paddingHorizontal: 20, marginTop: 24 },
  sectionTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 12 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  legendItem: { flexDirection: "row", alignItems: "center" },
  colorCircle: { width: 12, height: 12, borderRadius: 6, marginRight: 6 },
  legendText: { fontSize: 14 },
  eventsContainer: { paddingHorizontal: 20, marginTop: 28 },
  eventCard: {
    minHeight: 65,
    borderLeftWidth: 5,
    borderRadius: 10,
    backgroundColor: "#F7F7F7",
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  eventInfo: { flexShrink: 1 },
  eventTitle: { fontSize: 16, fontWeight: "600" },
  eventRoommate: { fontSize: 13, color: "#777", marginTop: 4 },
  eventRight: { flexDirection: "row", alignItems: "center", gap: 12 },
  eventColor: { width: 10, height: 10, borderRadius: 5 },
  deleteButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#EDEDED",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteButtonText: {
    fontSize: 16,
    lineHeight: 16,
    color: "#666",
    fontWeight: "700",
  },
  emptyState: { padding: 20, backgroundColor: "#F7F7F7", borderRadius: 10 },
  emptyText: { textAlign: "center", color: "#777" },
  addButton: {
    backgroundColor: "#000",
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 40,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  addButtonText: { color: "#FFF", fontSize: 16, fontWeight: "bold" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: "700" },
  modalSubtitle: { fontSize: 14, color: "#777", marginTop: 4, marginBottom: 16 },
  modalInput: {
    height: 50,
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#111",
    backgroundColor: "#FAFAFA",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 18,
  },
  modalCancel: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  modalCancelText: { color: "#666", fontWeight: "600" },
  modalSave: {
    backgroundColor: "#111",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
  },
  modalSaveDisabled: { opacity: 0.4 },
  modalSaveText: { color: "#fff", fontWeight: "700" },
});