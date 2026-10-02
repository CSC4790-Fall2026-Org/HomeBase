import { router } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";

import { fetchGoogleCalendarEvents } from "@/services/googleCalendar";

WebBrowser.maybeCompleteAuthSession();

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

import { Calendar } from "react-native-calendars";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

import CalendarTimeGrid from "@/components/CalendarTimeGrid";
import { parseICSFile } from "@/services/calendarImport";

type Roommate = {
  id: string;
  name: string;
  color: string;
};

type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  allDay?: boolean;
  roommateId: string;
  source?: "homebase" | "ics";
  externalId?: string;
};

type ViewMode = "month" | "week" | "day";

// Colors are assigned in member join order.
const PALETTE = [
  "#F4A6C1",
  "#A8D8EA",
  "#F6D98B",
  "#B7E4C7",
  "#D7B9F2",
  "#F2B79F",
];

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getTodayString(): string {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDayLabel(dateString: string): string {
  const date = new Date(`${dateString}T12:00:00`);

  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function getWeekDates(dateString: string): string[] {
  const date = new Date(`${dateString}T12:00:00`);

  const sunday = new Date(date);

  sunday.setDate(
    date.getDate() - date.getDay()
  );

  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(sunday);

    day.setDate(
      sunday.getDate() + index
    );

    const year = day.getFullYear();
    const month = String(
      day.getMonth() + 1
    ).padStart(2, "0");
    const dateNumber = String(
      day.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${dateNumber}`;
  });
}

// Alert.alert does not work as a normal confirmation dialog
// on Expo web, so use window.confirm there.
function confirmAction(
  message: string
): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(
      window.confirm(message)
    );
  }

  return new Promise((resolve) => {
    Alert.alert(
      "Are you sure?",
      message,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => resolve(false),
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => resolve(true),
        },
      ],
      {
        cancelable: true,
        onDismiss: () => resolve(false),
      }
    );
  });
}

// --------------------------------------------------
// SCREEN
// --------------------------------------------------

export default function CalendarScreen() {
  const { user } = useAuth();

  const today = getTodayString();

  const [connectingGoogle, setConnectingGoogle] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    redirectUri: makeRedirectUri(),
    scopes: ["https://www.googleapis.com/auth/calendar.readonly"],
  });

  const [houseId, setHouseId] =
    useState<string | null>(null);

  const [loadingHouse, setLoadingHouse] =
    useState(true);

  const [roommates, setRoommates] =
    useState<Roommate[]>([]);

  const [events, setEvents] =
    useState<CalendarEvent[]>([]);

  const [selectedDate, setSelectedDate] =
    useState(today);

  const [viewMode, setViewMode] =
    useState<ViewMode>("month");

  const [modalVisible, setModalVisible] =
    useState(false);

  const [newEventTitle, setNewEventTitle] =
    useState("");

  const [newEventDate, setNewEventDate] =
    useState(today);

  const [newEventStartTime, setNewEventStartTime] =
    useState("09:00");

  const [newEventEndTime, setNewEventEndTime] =
    useState("10:00");

  const [newEventLocation, setNewEventLocation] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [importing, setImporting] =
    useState(false);

  // --------------------------------------------------
  // FIND USER'S HOUSE
  // --------------------------------------------------

  useEffect(() => {
    const loadHouse = async () => {
      if (!user) {
        setHouseId(null);
        setLoadingHouse(false);
        return;
      }

      try {
        const userDoc = await getDoc(
          doc(db, "users", user.uid)
        );

        const data = userDoc.data();

        setHouseId(
          data?.houseId ?? null
        );
      } catch (error) {
        console.error(
          "LOAD HOUSE ERROR:",
          error
        );

        setHouseId(null);
      } finally {
        setLoadingHouse(false);
      }
    };

    loadHouse();
  }, [user]);

  // --------------------------------------------------
  // LIVE HOUSE MEMBERS
  // --------------------------------------------------

  useEffect(() => {
    if (!houseId) {
      setRoommates([]);
      return;
    }

    const membersQuery = query(
      collection(
        db,
        "houses",
        houseId,
        "members"
      ),
      orderBy("joinedAt", "asc")
    );

    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        const members: Roommate[] =
          snapshot.docs.map(
            (memberDoc, index) => {
              const data =
                memberDoc.data();

              return {
                id: memberDoc.id,

                name:
                  data.name ||
                  data.email?.split("@")[0] ||
                  "Member",

                color:
                  PALETTE[
                    index % PALETTE.length
                  ],
              };
            }
          );

        setRoommates(members);
      },
      (error) => {
        console.error(
          "MEMBERS LISTENER ERROR:",
          error
        );
      }
    );

    return unsubscribe;
  }, [houseId]);

  // --------------------------------------------------
  // LIVE HOUSE EVENTS
  // --------------------------------------------------

  useEffect(() => {
    if (!houseId) {
      setEvents([]);
      return;
    }

    const eventsQuery = query(
      collection(
        db,
        "houses",
        houseId,
        "events"
      ),
      orderBy("date", "asc")
    );

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const houseEvents: CalendarEvent[] =
          snapshot.docs.map(
            (eventDoc) => {
              const data =
                eventDoc.data();

              return {
                id: eventDoc.id,

                title:
                  data.title ||
                  "Untitled Event",

                date:
                  data.date ||
                  getTodayString(),

                // These defaults keep older
                // events compatible.
                startTime:
                  data.startTime ||
                  "09:00",

                endTime:
                  data.endTime ||
                  "10:00",

                location:
                  data.location || "",

                allDay:
                  data.allDay || false,

                roommateId:
                  data.roommateId || "",

                source:
                  data.source ||
                  "homebase",

                externalId:
                  data.externalId,
              };
            }
          );

        setEvents(houseEvents);
      },
      (error) => {
        console.error(
          "EVENTS LISTENER ERROR:",
          error
        );
      }
    );

    return unsubscribe;
  }, [houseId]);

  // --------------------------------------------------
  // OPEN ADD EVENT MODAL
  // --------------------------------------------------

  const openAddEvent = () => {
    setNewEventTitle("");
    setNewEventDate(selectedDate);
    setNewEventStartTime("09:00");
    setNewEventEndTime("10:00");
    setNewEventLocation("");
    setModalVisible(true);
  };

  // --------------------------------------------------
  // ADD HOMEBASE EVENT
  // --------------------------------------------------

  const addEvent = async () => {
    if (
      !user ||
      !houseId ||
      !newEventTitle.trim() ||
      saving
    ) {
      return;
    }

    // Validate date.
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(
        newEventDate
      )
    ) {
      Alert.alert(
        "Invalid date",
        "Use the format YYYY-MM-DD."
      );

      return;
    }

    // Validate time format.
    if (
      !/^\d{2}:\d{2}$/.test(
        newEventStartTime
      ) ||
      !/^\d{2}:\d{2}$/.test(
        newEventEndTime
      )
    ) {
      Alert.alert(
        "Invalid time",
        "Use the format HH:MM, such as 09:30."
      );

      return;
    }

    // Validate hour/minute values.
    const [startHour, startMinute] =
      newEventStartTime
        .split(":")
        .map(Number);

    const [endHour, endMinute] =
      newEventEndTime
        .split(":")
        .map(Number);

    if (
      startHour > 23 ||
      startMinute > 59 ||
      endHour > 23 ||
      endMinute > 59
    ) {
      Alert.alert(
        "Invalid time",
        "Enter a valid time between 00:00 and 23:59."
      );

      return;
    }

    if (
      newEventEndTime <=
      newEventStartTime
    ) {
      Alert.alert(
        "Invalid time",
        "The end time must be after the start time."
      );

      return;
    }

    try {
      setSaving(true);

      await addDoc(
        collection(
          db,
          "houses",
          houseId,
          "events"
        ),
        {
          title:
            newEventTitle.trim(),

          date:
            newEventDate,

          startTime:
            newEventStartTime,

          endTime:
            newEventEndTime,

          location:
            newEventLocation.trim(),

          allDay: false,

          // The event belongs to
          // the roommate who created it.
          roommateId:
            user.uid,

          source:
            "homebase",

          createdAt:
            serverTimestamp(),
        }
      );

      setModalVisible(false);

      setNewEventTitle("");
      setNewEventDate(selectedDate);
      setNewEventStartTime("09:00");
      setNewEventEndTime("10:00");
      setNewEventLocation("");
    } catch (error) {
      console.error(
        "ADD EVENT ERROR:",
        error
      );

      Alert.alert(
        "Error",
        "Could not save the event."
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // IMPORT .ICS CALENDAR
  // --------------------------------------------------

  const importGoogleEvents = async (accessToken: string) => {
    if (!user || !houseId) return;

    try {
      setConnectingGoogle(true);

      const googleEvents = await fetchGoogleCalendarEvents(accessToken);

      if (googleEvents.length === 0) {
        Alert.alert("No events found", "Nothing to import from this date range.");
        return;
      }

      // Skip anything already imported, so re-connecting doesn't duplicate events.
      const alreadyImported = new Set(
        events.filter((e) => e.externalId).map((e) => e.externalId)
      );

      const eventsCollection = collection(db, "houses", houseId, "events");
      let importedCount = 0;

      for (const event of googleEvents) {
        if (alreadyImported.has(event.externalId)) continue;

        await addDoc(eventsCollection, {
          title: event.title,
          date: event.date,
          startTime: event.startTime,
          endTime: event.endTime,
          location: event.location || "",
          allDay: event.allDay || false,
          // Attributed to whoever connected their account — same rule as
          // .ics imports and manually created events.
          roommateId: user.uid,
          source: "google",
          externalId: event.externalId,
          createdAt: serverTimestamp(),
        });

        importedCount++;
      }

      Alert.alert(
        "Google Calendar connected",
        `${importedCount} new event${importedCount === 1 ? "" : "s"} added.`
      );
    } catch (error) {
      console.error("GOOGLE IMPORT ERROR:", error);
      Alert.alert("Import failed", "We couldn't import your Google Calendar.");
    } finally {
      setConnectingGoogle(false);
    }
  };

  useEffect(() => {
    if (response?.type === "success" && response.authentication?.accessToken) {
      importGoogleEvents(response.authentication.accessToken);
    }
  }, [response]);


  const importCalendar = async () => {
    if (
      !user ||
      !houseId ||
      importing
    ) {
      return;
    }

    try {
      setImporting(true);

      const result =
        await DocumentPicker.getDocumentAsync({
          type: [
            "text/calendar",
            "application/ics",
            "*/*",
          ],

          copyToCacheDirectory: true,

          multiple: false,
        });

      if (result.canceled) {
        return;
      }

      const file =
        result.assets?.[0];

      if (!file) {
        return;
      }

      const contents =
        await FileSystem.readAsStringAsync(
          file.uri
        );

      const importedEvents =
        parseICSFile(contents);

      if (
        importedEvents.length === 0
      ) {
        Alert.alert(
          "No events found",
          "This calendar file did not contain any readable events."
        );

        return;
      }

      const eventsCollection =
        collection(
          db,
          "houses",
          houseId,
          "events"
        );

      let importedCount = 0;

      for (
        const event of importedEvents
      ) {
        await addDoc(
          eventsCollection,
          {
            title:
              event.title,

            date:
              event.date,

            startTime:
              event.startTime,

            endTime:
              event.endTime,

            location:
              event.location || "",

            allDay:
              event.allDay || false,

            // Imported events belong to
            // the roommate who imported them.
            roommateId:
              user.uid,

            source:
              "ics",

            externalId:
              event.externalId,

            createdAt:
              serverTimestamp(),
          }
        );

        importedCount++;
      }

      Alert.alert(
        "Calendar imported",
        `${importedCount} event${
          importedCount === 1
            ? ""
            : "s"
        } added to HomeBase.`
      );
    } catch (error) {
      console.error(
        "IMPORT CALENDAR ERROR:",
        error
      );

      Alert.alert(
        "Import failed",
        "We couldn't read this calendar file."
      );
    } finally {
      setImporting(false);
    }
  };

  // --------------------------------------------------
  // DELETE EVENT
  // --------------------------------------------------

  const deleteEvent = async (
    event: CalendarEvent
  ) => {
    if (
      !houseId ||
      !user
    ) {
      return;
    }

    // Only the person who created the
    // event can delete it.
    if (
      event.roommateId !==
      user.uid
    ) {
      return;
    }

    const confirmed =
      await confirmAction(
        `Delete "${event.title}"? This can't be undone.`
      );

    if (!confirmed) {
      return;
    }

    try {
      await deleteDoc(
        doc(
          db,
          "houses",
          houseId,
          "events",
          event.id
        )
      );
    } catch (error) {
      console.error(
        "DELETE EVENT ERROR:",
        error
      );

      Alert.alert(
        "Error",
        "Could not delete the event."
      );
    }
  };

  // --------------------------------------------------
  // CHANGE DAY
  // --------------------------------------------------

  const shiftDay = (
    delta: number
  ) => {
    const date = new Date(
      `${selectedDate}T12:00:00`
    );

    date.setDate(
      date.getDate() + delta
    );

    const year =
      date.getFullYear();

    const month =
      String(
        date.getMonth() + 1
      ).padStart(2, "0");

    const day =
      String(
        date.getDate()
      ).padStart(2, "0");

    setSelectedDate(
      `${year}-${month}-${day}`
    );
  };

  // --------------------------------------------------
  // MONTH VIEW MARKERS
  // --------------------------------------------------

  const markedDates: Record<
    string,
    any
  > = {};

  events.forEach((event) => {
    const roommate =
      roommates.find(
        (roommate) =>
          roommate.id ===
          event.roommateId
      );

    if (!roommate) {
      return;
    }

    if (
      !markedDates[event.date]
    ) {
      markedDates[event.date] = {
        marked: true,
        dots: [],
      };
    }

    markedDates[
      event.date
    ].dots.push({
      key: event.id,
      color: roommate.color,
    });
  });

  markedDates[selectedDate] = {
    ...markedDates[selectedDate],

    selected: true,

    selectedColor: "#000000",
  };

  // --------------------------------------------------
  // CALENDAR THEME
  // --------------------------------------------------

  const calendarTheme = {
    todayTextColor: "#000000",
    arrowColor: "#000000",

    textDayFontWeight:
      "500" as const,

    textMonthFontWeight:
      "bold" as const,

    textDayHeaderFontWeight:
      "600" as const,
  };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loadingHouse) {
    return (
      <SafeAreaView
        style={styles.center}
      >
        <ActivityIndicator
          size="large"
        />
      </SafeAreaView>
    );
  }

  // --------------------------------------------------
  // NO HOUSE
  // --------------------------------------------------

  if (!houseId) {
    return (
      <SafeAreaView
        style={styles.center}
      >
        <Text
          style={styles.title}
        >
          No House Yet
        </Text>

        <Text
          style={styles.emptyText}
        >
          Join or create a house before
          using the shared calendar.
        </Text>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------
  // MAIN CALENDAR
  // --------------------------------------------------

  return (
    <SafeAreaView
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
      >
        {/* HEADER */}

        <View
          style={styles.header}
        >
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.back()
            }
          >
            <Text
              style={
                styles.backButtonText
              }
            >
              ‹
            </Text>
          </Pressable>

          <Text
            style={styles.title}
          >
            Shared Calendar
          </Text>

          <View
            style={styles.placeholder}
          />
        </View>

        <Text
          style={styles.subtitle}
        >
          Keep track of everyone's
          schedule
        </Text>

        {/* ACTION BUTTONS */}

        <View
          style={styles.actionRow}
        >
          <Pressable
            style={
              styles.primaryButton
            }
            onPress={openAddEvent}
          >
            <Text
              style={
                styles.primaryButtonText
              }
            >
              + Add Event
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            onPress={() => promptAsync()}
            disabled={!request || connectingGoogle}
            >
            {connectingGoogle ? (
            <ActivityIndicator size="small" />
            ) : (
            <Text style={styles.secondaryButtonText}>
            + Connect Google Calendar
            </Text>
            )}
            </Pressable>
        </View>



        <Text
          style={
            styles.importHint
          }
        >
          Import a .ics file from Google
          Calendar, Outlook, Apple Calendar,
          or another calendar app.
        </Text>

        {/* VIEW TOGGLE */}

        <View
          style={styles.viewToggle}
        >
          {(["month", "week", "day"] as const).map(
            (mode) => (
              <Pressable
                key={mode}
                style={[
                  styles.viewToggleButton,
                  viewMode === mode &&
                    styles.viewToggleButtonActive,
                ]}
                onPress={() =>
                  setViewMode(mode)
                }
              >
                <Text
                  style={[
                    styles.viewToggleText,
                    viewMode === mode &&
                      styles.viewToggleTextActive,
                  ]}
                >
                  {mode.charAt(0).toUpperCase() +
                    mode.slice(1)}
                </Text>
              </Pressable>
            )
          )}
        </View>

        {/* CALENDAR */}

        <View
          style={
            styles.calendarContainer
          }
        >
          {/* MONTH VIEW */}

          {viewMode === "month" && (
            <Calendar
              current={
                selectedDate
              }
              onDayPress={(day) => {
                setSelectedDate(
                  day.dateString
                );
              }}
              markingType="multi-dot"
              markedDates={
                markedDates
              }
              theme={
                calendarTheme
              }
            />
          )}

          {/* WEEK VIEW */}

          {viewMode === "week" && (
            <>
              <View
                style={styles.weekHeader}
              >
                <Pressable
                  style={
                    styles.dayNavArrow
                  }
                  onPress={() =>
                    shiftDay(-7)
                  }
                >
                  <Text
                    style={
                      styles.dayNavArrowText
                    }
                  >
                    ‹
                  </Text>
                </Pressable>

                <Text
                  style={
                    styles.weekHeaderText
                  }
                >
                  {formatDayLabel(
                    getWeekDates(
                      selectedDate
                    )[0]
                  )}{" "}
                  –{" "}
                  {formatDayLabel(
                    getWeekDates(
                      selectedDate
                    )[6]
                  )}
                </Text>

                <Pressable
                  style={
                    styles.dayNavArrow
                  }
                  onPress={() =>
                    shiftDay(7)
                  }
                >
                  <Text
                    style={
                      styles.dayNavArrowText
                    }
                  >
                    ›
                  </Text>
                </Pressable>
              </View>

              <CalendarTimeGrid
                dates={getWeekDates(
                  selectedDate
                )}
                events={events}
                roommates={
                  roommates
                }
                currentUserId={
                  user?.uid
                }
                onDeleteEvent={
                  deleteEvent
                }
              />
            </>
          )}

          {/* DAY VIEW */}

          {viewMode === "day" && (
            <>
              <View
                style={
                  styles.dayNav
                }
              >
                <Pressable
                  style={
                    styles.dayNavArrow
                  }
                  onPress={() =>
                    shiftDay(-1)
                  }
                >
                  <Text
                    style={
                      styles.dayNavArrowText
                    }
                  >
                    ‹
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    setSelectedDate(
                      today
                    )
                  }
                >
                  <Text
                    style={
                      styles.dayNavLabel
                    }
                  >
                    {formatDayLabel(
                      selectedDate
                    )}
                  </Text>
                </Pressable>

                <Pressable
                  style={
                    styles.dayNavArrow
                  }
                  onPress={() =>
                    shiftDay(1)
                  }
                >
                  <Text
                    style={
                      styles.dayNavArrowText
                    }
                  >
                    ›
                  </Text>
                </Pressable>
              </View>

              <CalendarTimeGrid
                dates={[
                  selectedDate,
                ]}
                events={events}
                roommates={
                  roommates
                }
                currentUserId={
                  user?.uid
                }
                onDeleteEvent={
                  deleteEvent
                }
              />
            </>
          )}
        </View>

        {/* EVENT LIST */}

        <View
          style={styles.eventSection}
        >
          <Text
            style={
              styles.sectionTitle
            }
          >
            Events
          </Text>

          {events.length === 0 ? (
            <Text
              style={
                styles.noEventsText
              }
            >
              No events yet. Add an event
              or import your calendar.
            </Text>
          ) : (
            events
              .slice()
              .sort((a, b) => {
                if (
                  a.date !== b.date
                ) {
                  return a.date.localeCompare(
                    b.date
                  );
                }

                return (
                  (a.startTime ||
                    "00:00").localeCompare(
                    b.startTime ||
                      "00:00"
                  )
                );
              })
              .map((event) => {
                const roommate =
                  roommates.find(
                    (member) =>
                      member.id ===
                      event.roommateId
                  );

                const isOwner =
                  event.roommateId ===
                  user?.uid;

                return (
                  <View
                    key={event.id}
                    style={
                      styles.eventCard
                    }
                  >
                    <View
                      style={[
                        styles.eventColor,
                        {
                          backgroundColor:
                            roommate?.color ||
                            "#CCCCCC",
                        },
                      ]}
                    />

                    <View
                      style={
                        styles.eventInfo
                      }
                    >
                      <Text
                        style={
                          styles.eventTitle
                        }
                      >
                        {event.title}
                      </Text>

                      <Text
                        style={
                          styles.eventDetails
                        }
                      >
                        {event.date}
                        {" • "}
                        {event.startTime ||
                          "09:00"}
                        {" – "}
                        {event.endTime ||
                          "10:00"}
                      </Text>

                      {event.location ? (
                        <Text
                          style={
                            styles.eventDetails
                          }
                        >
                          📍{" "}
                          {event.location}
                        </Text>
                      ) : null}

                      <Text
                        style={
                          styles.eventOwner
                        }
                      >
                        {roommate?.name ||
                          "Roommate"}
                        {event.source ===
                        "ics"
                          ? " • Imported"
                          : ""}
                      </Text>
                    </View>

                    {isOwner && (
                      <Pressable
                        style={
                          styles.deleteButton
                        }
                        onPress={() =>
                          deleteEvent(
                            event
                          )
                        }
                      >
                        <Text
                          style={
                            styles.deleteButtonText
                          }
                        >
                          Delete
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })
          )}
        </View>
      </ScrollView>

      {/* ADD EVENT MODAL */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() =>
          setModalVisible(false)
        }
      >
        <View
          style={
            styles.modalOverlay
          }
        >
          <View
            style={styles.modal}
          >
            <Text
              style={
                styles.modalTitle
              }
            >
              Add Event
            </Text>

            <Text
              style={
                styles.inputLabel
              }
            >
              Event Name
            </Text>

            <TextInput
              style={styles.input}
              value={
                newEventTitle
              }
              onChangeText={
                setNewEventTitle
              }
              placeholder="e.g. Roommate Dinner"
              placeholderTextColor="#999"
            />

            <Text
              style={
                styles.inputLabel
              }
            >
              Date
            </Text>

            <TextInput
              style={styles.input}
              value={
                newEventDate
              }
              onChangeText={
                setNewEventDate
              }
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#999"
              autoCapitalize="none"
            />

            <View
              style={
                styles.timeRow
              }
            >
              <View
                style={
                  styles.timeInputContainer
                }
              >
                <Text
                  style={
                    styles.inputLabel
                  }
                >
                  Start Time
                </Text>

                <TextInput
                  style={styles.input}
                  value={
                    newEventStartTime
                  }
                  onChangeText={
                    setNewEventStartTime
                  }
                  placeholder="09:00"
                  placeholderTextColor="#999"
                  keyboardType="numbers-and-punctuation"
                />
              </View>

              <View
                style={
                  styles.timeInputContainer
                }
              >
                <Text
                  style={
                    styles.inputLabel
                  }
                >
                  End Time
                </Text>

                <TextInput
                  style={styles.input}
                  value={
                    newEventEndTime
                  }
                  onChangeText={
                    setNewEventEndTime
                  }
                  placeholder="10:00"
                  placeholderTextColor="#999"
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            </View>

            <Text
              style={
                styles.inputLabel
              }
            >
              Location
            </Text>

            <TextInput
              style={styles.input}
              value={
                newEventLocation
              }
              onChangeText={
                setNewEventLocation
              }
              placeholder="Optional"
              placeholderTextColor="#999"
            />

            <View
              style={
                styles.modalButtonRow
              }
            >
              <Pressable
                style={
                  styles.cancelButton
                }
                onPress={() =>
                  setModalVisible(false)
                }
                disabled={saving}
              >
                <Text
                  style={
                    styles.cancelButtonText
                  }
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                style={
                  styles.saveButton
                }
                onPress={addEvent}
                disabled={
                  saving ||
                  !newEventTitle.trim()
                }
              >
                {saving ? (
                  <ActivityIndicator
                    color="#FFFFFF"
                  />
                ) : (
                  <Text
                    style={
                      styles.saveButtonText
                    }
                  >
                    Save Event
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  scrollContent: {
    paddingBottom: 40,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    padding: 24,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
  },

  backButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  backButtonText: {
    fontSize: 38,
    fontWeight: "300",
    color: "#000000",
    lineHeight: 42,
  },

  placeholder: {
    width: 42,
  },

  title: {
    fontSize: 25,
    fontWeight: "700",
    color: "#000000",
    textAlign: "center",
  },

  subtitle: {
    fontSize: 14,
    color: "#666666",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 18,
  },

  actionRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
  },

  primaryButton: {
    flex: 1,
    backgroundColor: "#000000",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },

  secondaryButton: {
    flex: 1,
    backgroundColor: "#F3F3F3",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: "#000000",
    fontSize: 14,
    fontWeight: "600",
  },

  importHint: {
    fontSize: 12,
    color: "#777777",
    textAlign: "center",
    marginHorizontal: 25,
    marginTop: 8,
    marginBottom: 16,
  },

  viewToggle: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: "#F1F1F1",
    borderRadius: 10,
    padding: 3,
  },

  viewToggleButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },

  viewToggleButtonActive: {
    backgroundColor: "#FFFFFF",
  },

  viewToggleText: {
    fontSize: 13,
    color: "#666666",
    fontWeight: "500",
  },

  viewToggleTextActive: {
    color: "#000000",
    fontWeight: "700",
  },

  calendarContainer: {
    marginHorizontal: 16,
  },

  weekHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 4,
  },

  weekHeaderText: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
    color: "#000000",
  },

  dayNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  dayNavArrow: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F3F3F3",
    alignItems: "center",
    justifyContent: "center",
  },

  dayNavArrowText: {
    fontSize: 28,
    color: "#000000",
    lineHeight: 30,
  },

  dayNavLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#000000",
  },

  eventSection: {
    marginHorizontal: 20,
    marginTop: 24,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#000000",
    marginBottom: 12,
  },

  noEventsText: {
    fontSize: 14,
    color: "#777777",
    paddingVertical: 15,
  },

  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    marginBottom: 10,
    padding: 12,
  },

  eventColor: {
    width: 5,
    alignSelf: "stretch",
    borderRadius: 3,
    marginRight: 12,
  },

  eventInfo: {
    flex: 1,
  },

  eventTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#000000",
    marginBottom: 4,
  },

  eventDetails: {
    fontSize: 12,
    color: "#666666",
    marginTop: 2,
  },

  eventOwner: {
    fontSize: 12,
    color: "#888888",
    marginTop: 4,
  },

  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginLeft: 8,
  },

  deleteButtonText: {
    color: "#C0392B",
    fontSize: 12,
    fontWeight: "600",
  },

  emptyText: {
    fontSize: 15,
    color: "#666666",
    textAlign: "center",
    marginTop: 10,
    maxWidth: 300,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "flex-end",
  },

  modal: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 35,
  },

  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#000000",
    marginBottom: 20,
  },

  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333333",
    marginBottom: 6,
  },

  input: {
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: "#000000",
    marginBottom: 14,
    backgroundColor: "#FFFFFF",
  },

  timeRow: {
    flexDirection: "row",
    gap: 10,
  },

  timeInputContainer: {
    flex: 1,
  },

  modalButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },

  cancelButton: {
    flex: 1,
    backgroundColor: "#F1F1F1",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },

  cancelButtonText: {
    color: "#000000",
    fontSize: 14,
    fontWeight: "600",
  },

  saveButton: {
    flex: 1,
    backgroundColor: "#000000",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});