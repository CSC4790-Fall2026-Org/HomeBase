//import * as WebBrowser from "expo-web-browser";
//import * as Google from "expo-auth-session/providers/google";
//import { makeRedirectUri } from "expo-auth-session";
import { useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { router } from "expo-router";

//WebBrowser.maybeCompleteAuthSession();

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

const roommates: Roommate[] = [
  {
    id: "kate",
    name: "Kate",
    color: "#F4A6C1",
  },
  {
    id: "lacey",
    name: "Lacey",
    color: "#A8D8EA",
  },
  {
    id: "grace",
    name: "Grace",
    color: "#F6D98B",
  },
];

// Temporary events.
// These will eventually come from Google Calendar.
const events: CalendarEvent[] = [
  {
    id: "1",
    title: "Class",
    date: "2026-09-21",
    roommateId: "kate",
  },
  {
    id: "2",
    title: "Dinner with friends",
    date: "2026-09-21",
    roommateId: "lacey",
  },
  {
    id: "3",
    title: "Work",
    date: "2026-09-22",
    roommateId: "grace",
  },
  {
    id: "4",
    title: "Study group",
    date: "2026-09-24",
    roommateId: "kate",
  },
];

export default function CalendarScreen() {
  //const redirectUri = makeRedirectUri({
  //  scheme: "homebase",
  //  path: "redirect",
  //});

  //const [request, response, promptAsync] = Google.useAuthRequest({
  //  clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
  //  redirectUri,
  //  scopes: [
  //    "https://www.googleapis.com/auth/calendar.readonly",
  //  ],
  //});

  <Pressable
    style={styles.googleButton}
    onPress={() => alert("Google Calendar connection coming soon!")}
  >
    <Text style={styles.googleButtonText}>
      + Connect My Google Calendar
    </Text>
  </Pressable>


  const today = new Date().toISOString().split("T")[0];

  const [selectedDate, setSelectedDate] = useState(today);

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

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <Text style={styles.title}>Shared Calendar</Text>

          <View style={styles.placeholder} />
        </View>

        <Text style={styles.subtitle}>
          Keep track of everyone's schedule
        </Text>

        <View style={styles.calendarContainer}>
          <Calendar
            current={selectedDate}
            onDayPress={(day) => setSelectedDate(day.dateString)}
            markingType="multi-dot"
            markedDates={markedDates}
            theme={{
              todayTextColor: "#000000",
              arrowColor: "#000000",
              textDayFontWeight: "500",
              textMonthFontWeight: "bold",
              textDayHeaderFontWeight: "600",
            }}
          />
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

                <Text style={styles.legendText}>
                  {roommate.name}
                </Text>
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
              <Text style={styles.emptyText}>
                No events scheduled
              </Text>
            </View>
          ) : (
            selectedEvents.map((event) => {
              const roommate = roommates.find(
                (roommate) => roommate.id === event.roommateId
              );

              if (!roommate) {
                return null;
              }

              return (
                <View
                  key={event.id}
                  style={[
                    styles.eventCard,
                    {
                      borderLeftColor: roommate.color,
                    },
                  ]}
                >
                  <View>
                    <Text style={styles.eventTitle}>
                      {event.title}
                    </Text>

                    <Text style={styles.eventRoommate}>
                      {roommate.name}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.eventColor,
                      { backgroundColor: roommate.color },
                    ]}
                  />
                </View>
              );
            })
          )}
        </View>

        <Pressable style={styles.addButton}>
          <Text style={styles.addButtonText}>
            + Add Event
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
  },

  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
  },

  backButtonText: {
    fontSize: 36,
    fontWeight: "300",
  },

  placeholder: {
    width: 40,
  },

  title: {
    fontSize: 26,
    fontWeight: "bold",
  },

  subtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },

  calendarContainer: {
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E5E5",
  },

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

  googleButtonText: {
    color: "#000000",
    fontSize: 15,
    fontWeight: "600",
  },

  legendContainer: {
    paddingHorizontal: 20,
    marginTop: 24,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
  },

  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },

  legendItem: {
    flexDirection: "row",
    alignItems: "center",
  },

  colorCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
  },

  legendText: {
    fontSize: 14,
  },

  eventsContainer: {
    paddingHorizontal: 20,
    marginTop: 28,
  },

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

  eventTitle: {
    fontSize: 16,
    fontWeight: "600",
  },

  eventRoommate: {
    fontSize: 13,
    color: "#777",
    marginTop: 4,
  },

  eventColor: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  emptyState: {
    padding: 20,
    backgroundColor: "#F7F7F7",
    borderRadius: 10,
  },

  emptyText: {
    textAlign: "center",
    color: "#777",
  },

  addButton: {
    backgroundColor: "#000",
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 40,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },

  addButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});