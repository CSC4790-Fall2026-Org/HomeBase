import * as Clipboard from "expo-clipboard";
import * as Crypto from "expo-crypto";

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
  setDoc,
} from "firebase/firestore";

import { useEffect, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Calendar } from "react-native-calendars";

import { useAuth } from "@/context/AuthContext";
import { db } from "@/services/firebase";

// --------------------------------------------------
// CONFIG
// Replace YOUR_PROJECT_ID with your Firebase project id after deploying
// the calendarFeed Cloud Function.
// --------------------------------------------------

const FEED_BASE_URL =
  "https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/calendarFeed";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type Roommate = {
  id: string;
  name: string;
  color: string;
};

type Visibility = "private" | "house";

// "event"    = a personal event; shows the person as Away in "Right Now".
// "reminder" = a house-wide note not tied to anyone; never shows anyone as away.
type EventType = "event" | "reminder";

type RecurrenceFrequency = "daily" | "weekly" | "monthly";

type Recurrence = {
  frequency: RecurrenceFrequency;
  interval: number; // every N days / weeks / months
  daysOfWeek?: number[]; // 0 (Sun) – 6 (Sat), weekly only
  until: string; // "YYYY-MM-DD", inclusive — repeat stops after this date
};

type CalendarEvent = {
  id: string;
  type: EventType;
  title: string;
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD" — same as startDate unless multi-day
  startTime?: string; // "HH:MM" (24h, storage format), omitted when allDay
  endTime?: string;
  allDay: boolean;
  location?: string;
  visibility: Visibility;
  roommateId: string; // creator
  recurrence: Recurrence | null;
};

// One expanded instance of an event, anchored to the specific day it's
// being shown for.
type Occurrence = {
  event: CalendarEvent;
  occurrenceStart: string; // the start date of THIS instance (may differ
  // from event.startDate for a recurring event)
};

// Colors are assigned in member join order.
const PALETTE = [
  "#F4A6C1",
  "#A8D8EA",
  "#F6D98B",
  "#B7E4C7",
  "#D7B9F2",
  "#F2B79F",
];

// Reminders aren't tied to a person, so they get a neutral color.
const REMINDER_COLOR = "#B8B2C8";

const WEEKDAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

const HOUR_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

// Theme tokens matched to the Expenses / Chores / Notes / Groceries / Home screens
const COLORS = {
  background: "#FBF9F6",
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
  mintText: "#2F6B49",
  border: "#EEE9F5",
  line: "#EEE9F5",
};

// --------------------------------------------------
// DATE / TIME HELPERS
// --------------------------------------------------

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseDate(dateString: string): Date {
  return new Date(`${dateString}T00:00:00`);
}

function addDaysToDate(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function addDays(dateString: string, days: number): string {
  return toDateString(addDaysToDate(parseDate(dateString), days));
}

function diffDays(a: string, b: string): number {
  return Math.round(
    (parseDate(b).getTime() - parseDate(a).getTime()) / 86400000
  );
}

function getTodayString(): string {
  return toDateString(new Date());
}

function formatDayLabel(dateString: string): string {
  return parseDate(dateString).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatShortDate(dateString: string): string {
  return parseDate(dateString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// Times are stored as 24h "HH:MM" (so sorting, comparison, and the ICS
// feed keep working) but always displayed and picked in 12h AM/PM.
type Period = "AM" | "PM";

function split24(time: string): { hour12: number; minute: number; period: Period } {
  const [h, m] = time.split(":").map(Number);
  const hour24 = Number.isFinite(h) ? h : 9;
  return {
    hour12: hour24 % 12 === 0 ? 12 : hour24 % 12,
    minute: Number.isFinite(m) ? m : 0,
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

function join24(hour12: number, minute: number, period: Period): string {
  const hour24 = (hour12 % 12) + (period === "PM" ? 12 : 0);
  return `${pad2(hour24)}:${pad2(minute)}`;
}

function formatTime12(time?: string): string {
  if (!time) return "";
  const { hour12, minute, period } = split24(time);
  return `${hour12}:${pad2(minute)} ${period}`;
}

// Alert.alert does not work as a normal confirmation dialog on Expo web,
// so use window.confirm there.
function confirmAction(
  message: string,
  confirmLabel: string = "Delete"
): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(message));
  }

  return new Promise((resolve) => {
    Alert.alert(
      "Are you sure?",
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: "destructive",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

// --------------------------------------------------
// RECURRENCE EXPANSION
//
// Each event is stored once, even if it repeats. This walks a date
// window and returns the start date of every instance that overlaps it
// (an instance can be multi-day, so "overlaps" accounts for that span).
// --------------------------------------------------

function getOccurrenceStarts(
  event: CalendarEvent,
  rangeStart: string,
  rangeEnd: string
): string[] {
  const spanDays = Math.max(0, diffDays(event.startDate, event.endDate));
  const windowStart = addDays(rangeStart, -spanDays);
  const starts: string[] = [];

  if (!event.recurrence) {
    if (event.startDate <= rangeEnd && event.endDate >= rangeStart) {
      starts.push(event.startDate);
    }
    return starts;
  }

  const { frequency, interval, daysOfWeek, until } = event.recurrence;
  const seriesEnd = until < rangeEnd ? until : rangeEnd;

  if (event.startDate > seriesEnd) {
    return starts;
  }

  if (frequency === "daily") {
    let cursor = event.startDate;

    while (cursor <= seriesEnd) {
      if (cursor >= windowStart && cursor <= rangeEnd) {
        starts.push(cursor);
      }
      cursor = addDays(cursor, Math.max(1, interval));
    }
  } else if (frequency === "weekly") {
    const days =
      daysOfWeek && daysOfWeek.length > 0
        ? daysOfWeek
        : [parseDate(event.startDate).getDay()];

    const firstWeekStart = addDays(
      event.startDate,
      -parseDate(event.startDate).getDay()
    );

    let weekStart = firstWeekStart;

    while (weekStart <= seriesEnd) {
      for (const dow of days) {
        const occ = addDays(weekStart, dow);

        if (occ < event.startDate || occ > seriesEnd) continue;
        if (occ >= windowStart && occ <= rangeEnd) {
          starts.push(occ);
        }
      }
      weekStart = addDays(weekStart, 7 * Math.max(1, interval));
    }
  } else if (frequency === "monthly") {
    const startD = parseDate(event.startDate);
    const dayOfMonth = startD.getDate();
    let monthCursor = new Date(startD.getFullYear(), startD.getMonth(), 1);
    let guard = 0;

    while (guard < 500) {
      guard++;

      const occDate = new Date(
        monthCursor.getFullYear(),
        monthCursor.getMonth(),
        dayOfMonth
      );

      // Skip months that don't have this day (e.g. the 31st in February).
      if (occDate.getMonth() === monthCursor.getMonth()) {
        const occStr = toDateString(occDate);

        if (occStr > seriesEnd) break;

        if (
          occStr >= event.startDate &&
          occStr >= windowStart &&
          occStr <= rangeEnd
        ) {
          starts.push(occStr);
        }
      }

      monthCursor = new Date(
        monthCursor.getFullYear(),
        monthCursor.getMonth() + Math.max(1, interval),
        1
      );

      if (toDateString(monthCursor) > seriesEnd) break;
    }
  }

  return starts;
}

// --------------------------------------------------
// TIME PICKER (inline, 12-hour with AM/PM — no manual typing)
// --------------------------------------------------

function TimePicker({
  value,
  onChange,
}: {
  value: string; // "HH:MM" 24h
  onChange: (next: string) => void;
}) {
  const { hour12, minute, period } = split24(value);

  return (
    <View style={styles.pickerPanel}>
      <Text style={styles.pickerLabel}>Hour</Text>
      <View style={styles.pickerGrid}>
        {HOUR_OPTIONS.map((h) => (
          <Pressable
            key={h}
            style={[styles.pickerChip, h === hour12 && styles.pickerChipActive]}
            onPress={() => onChange(join24(h, minute, period))}
          >
            <Text
              style={[
                styles.pickerChipText,
                h === hour12 && styles.pickerChipTextActive,
              ]}
            >
              {h}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.pickerLabel}>Minute</Text>
      <View style={styles.pickerGrid}>
        {MINUTE_OPTIONS.map((m) => (
          <Pressable
            key={m}
            style={[styles.pickerChip, m === minute && styles.pickerChipActive]}
            onPress={() => onChange(join24(hour12, m, period))}
          >
            <Text
              style={[
                styles.pickerChipText,
                m === minute && styles.pickerChipTextActive,
              ]}
            >
              {pad2(m)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.segmented}>
        {(["AM", "PM"] as const).map((p) => (
          <Pressable
            key={p}
            style={[
              styles.segmentButton,
              p === period && styles.segmentButtonActive,
            ]}
            onPress={() => onChange(join24(hour12, minute, p))}
          >
            <Text
              style={[
                styles.segmentText,
                p === period && styles.segmentTextActive,
              ]}
            >
              {p}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// --------------------------------------------------
// SCREEN
// --------------------------------------------------

export default function CalendarScreen() {
  const { user } = useAuth();

  const today = getTodayString();

  const [houseId, setHouseId] = useState<string | null>(null);
  const [loadingHouse, setLoadingHouse] = useState(true);
  const [roommates, setRoommates] = useState<Roommate[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [visibleMonth, setVisibleMonth] = useState(today.slice(0, 7)); // "YYYY-MM"

  const [now, setNow] = useState(() => new Date());

  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  // Calendar feed (ICS link) state
  const [feedToken, setFeedToken] = useState<string | null>(null);
  const [feedModalVisible, setFeedModalVisible] = useState(false);
  const [feedBusy, setFeedBusy] = useState(false);

  const [newEventType, setNewEventType] = useState<EventType>("event");
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventStartDate, setNewEventStartDate] = useState(today);
  const [newEventEndDate, setNewEventEndDate] = useState("");
  const [newEventAllDay, setNewEventAllDay] = useState(false);
  const [newEventStartTime, setNewEventStartTime] = useState("09:00");
  const [newEventEndTime, setNewEventEndTime] = useState("10:00");
  const [activeTimePicker, setActiveTimePicker] = useState<
    "start" | "end" | null
  >(null);
  const [newEventLocation, setNewEventLocation] = useState("");
  const [newEventVisibility, setNewEventVisibility] =
    useState<Visibility>("house");
  const [newEventRepeat, setNewEventRepeat] = useState<
    "none" | RecurrenceFrequency
  >("none");
  const [newEventRepeatInterval, setNewEventRepeatInterval] = useState("1");
  const [newEventRepeatDays, setNewEventRepeatDays] = useState<number[]>([]);
  const [newEventRepeatUntil, setNewEventRepeatUntil] = useState("");

  const isReminderForm = newEventType === "reminder";

  // Keep "Right Now" fresh without a full screen refresh.
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  // --------------------------------------------------
  // FIND USER'S HOUSE
  // --------------------------------------------------

  useEffect(() => {
    const loadHouse = async () => {
      if (!user) {
        setHouseId(null);
        setFeedToken(null);
        setLoadingHouse(false);
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        setHouseId(userDoc.data()?.houseId ?? null);
        setFeedToken(userDoc.data()?.calendarToken ?? null);
      } catch (error) {
        console.error("LOAD HOUSE ERROR:", error);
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
      (error) => console.error("MEMBERS LISTENER ERROR:", error)
    );

    return unsubscribe;
  }, [houseId]);

  // --------------------------------------------------
  // LIVE HOUSE EVENTS
  // (defaults here keep old-format docs — {date, startTime, endTime} with
  // no type/visibility/recurrence — working without a migration. Docs with
  // no "type" are treated as personal events.)
  // --------------------------------------------------

  useEffect(() => {
    if (!houseId) {
      setEvents([]);
      return;
    }

    const eventsQuery = query(collection(db, "houses", houseId, "events"));

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const houseEvents: CalendarEvent[] = snapshot.docs.map((eventDoc) => {
          const data = eventDoc.data();
          const startDate = data.startDate || data.date || getTodayString();
          const endDate = data.endDate || data.date || startDate;
          const type: EventType = data.type === "reminder" ? "reminder" : "event";

          return {
            id: eventDoc.id,
            type,
            title: data.title || "Untitled Event",
            startDate,
            endDate,
            startTime: data.startTime || undefined,
            endTime: data.endTime || undefined,
            allDay:
              typeof data.allDay === "boolean" ? data.allDay : !data.startTime,
            location: data.location || "",
            // Reminders are always house-wide.
            visibility:
              type === "reminder"
                ? "house"
                : data.visibility === "private"
                ? "private"
                : "house",
            roommateId: data.roommateId || "",
            recurrence: data.recurrence || null,
          };
        });

        setEvents(houseEvents);
      },
      (error) => console.error("EVENTS LISTENER ERROR:", error)
    );

    return unsubscribe;
  }, [houseId]);

  // Private events are only ever shown to the person who made them.
  const visibleEvents = useMemo(
    () =>
      events.filter(
        (event) => event.visibility === "house" || event.roommateId === user?.uid
      ),
    [events, user?.uid]
  );

  // --------------------------------------------------
  // MONTH MARKERS (dots on days that have an occurrence)
  // --------------------------------------------------

  const monthRange = useMemo(() => {
    const [year, month] = visibleMonth.split("-").map(Number);
    const firstOfMonth = new Date(year, month - 1, 1);
    const lastOfMonth = new Date(year, month, 0);

    return {
      rangeStart: toDateString(addDaysToDate(firstOfMonth, -7)),
      rangeEnd: toDateString(addDaysToDate(lastOfMonth, 7)),
    };
  }, [visibleMonth]);

  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};

    visibleEvents.forEach((event) => {
      let dotColor: string;

      if (event.type === "reminder") {
        dotColor = REMINDER_COLOR;
      } else {
        const roommate = roommates.find((r) => r.id === event.roommateId);
        if (!roommate) return;
        dotColor = roommate.color;
      }

      const spanDays = Math.max(0, diffDays(event.startDate, event.endDate));

      const starts = getOccurrenceStarts(
        event,
        monthRange.rangeStart,
        monthRange.rangeEnd
      );

      starts.forEach((start) => {
        for (let i = 0; i <= spanDays; i++) {
          const day = addDays(start, i);
          if (day < monthRange.rangeStart || day > monthRange.rangeEnd) continue;

          if (!marks[day]) {
            marks[day] = { marked: true, dots: [] };
          }
          marks[day].dots.push({
            key: `${event.id}-${start}-${i}`,
            color: dotColor,
          });
        }
      });
    });

    marks[selectedDate] = {
      ...marks[selectedDate],
      selected: true,
      selectedColor: COLORS.accent,
    };

    return marks;
  }, [visibleEvents, roommates, monthRange, selectedDate]);

  // --------------------------------------------------
  // AGENDA FOR THE SELECTED DAY
  // --------------------------------------------------

  const agendaOccurrences: Occurrence[] = useMemo(() => {
    const matches: Occurrence[] = [];

    visibleEvents.forEach((event) => {
      const starts = getOccurrenceStarts(event, selectedDate, selectedDate);
      starts.forEach((occurrenceStart) => {
        matches.push({ event, occurrenceStart });
      });
    });

    return matches.sort((a, b) => {
      if (a.event.allDay !== b.event.allDay) {
        return a.event.allDay ? -1 : 1;
      }
      return (a.event.startTime || "00:00").localeCompare(
        b.event.startTime || "00:00"
      );
    });
  }, [visibleEvents, selectedDate]);

  // --------------------------------------------------
  // "RIGHT NOW" — WHO'S HOME
  // Only personal events count. Reminders never mark anyone as away.
  // --------------------------------------------------

  const nowDateString = toDateString(now);
  const nowTimeString = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

  const rightNowStatuses = useMemo(() => {
    return roommates.map((roommate) => {
      const awayEvent = visibleEvents.find((event) => {
        if (event.type !== "event") return false;
        if (event.roommateId !== roommate.id) return false;
        if (event.visibility !== "house") return false;

        const starts = getOccurrenceStarts(event, nowDateString, nowDateString);
        if (starts.length === 0) return false;

        if (event.allDay) return true;
        if (!event.startTime || !event.endTime) return false;

        return (
          nowTimeString >= event.startTime && nowTimeString < event.endTime
        );
      });

      return { roommate, awayEvent };
    });
  }, [roommates, visibleEvents, nowDateString, nowTimeString]);

  // --------------------------------------------------
  // ADD EVENT
  // --------------------------------------------------

  const resetForm = () => {
    setNewEventType("event");
    setNewEventTitle("");
    setNewEventStartDate(selectedDate);
    setNewEventEndDate("");
    setNewEventAllDay(false);
    setNewEventStartTime("09:00");
    setNewEventEndTime("10:00");
    setActiveTimePicker(null);
    setNewEventLocation("");
    setNewEventVisibility("house");
    setNewEventRepeat("none");
    setNewEventRepeatInterval("1");
    setNewEventRepeatDays([]);
    setNewEventRepeatUntil("");
  };

  const openAddEvent = () => {
    resetForm();
    setModalVisible(true);
  };

  const toggleRepeatDay = (dayIndex: number) => {
    setNewEventRepeatDays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort()
    );
  };

  const toggleTimePicker = (which: "start" | "end") => {
    setActiveTimePicker((current) => (current === which ? null : which));
  };

  const addEvent = async () => {
    if (!user || !houseId || !newEventTitle.trim() || saving) return;

    const title = newEventTitle.trim();
    const startDate = newEventStartDate.trim();
    const endDate = newEventEndDate.trim() || startDate;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      Alert.alert("Invalid date", "Use the format YYYY-MM-DD for the start date.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      Alert.alert("Invalid date", "Use the format YYYY-MM-DD for the end date.");
      return;
    }
    if (endDate < startDate) {
      Alert.alert("Invalid date", "The end date can't be before the start date.");
      return;
    }

    let startTime: string | null = null;
    let endTime: string | null = null;

    if (!newEventAllDay) {
      if (startDate === endDate && newEventEndTime <= newEventStartTime) {
        Alert.alert("Invalid time", "The end time must be after the start time.");
        return;
      }

      startTime = newEventStartTime;
      endTime = newEventEndTime;
    }

    let recurrence: Recurrence | null = null;

    if (newEventRepeat !== "none") {
      const interval = parseInt(newEventRepeatInterval, 10);

      if (!Number.isFinite(interval) || interval < 1) {
        Alert.alert("Invalid repeat", "Enter a repeat interval of 1 or more.");
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newEventRepeatUntil)) {
        Alert.alert(
          "Invalid repeat",
          "Choose an end date for the repeat (YYYY-MM-DD)."
        );
        return;
      }
      if (newEventRepeatUntil < startDate) {
        Alert.alert(
          "Invalid repeat",
          "The repeat end date can't be before the start date."
        );
        return;
      }

      recurrence = {
        frequency: newEventRepeat,
        interval,
        until: newEventRepeatUntil,
        ...(newEventRepeat === "weekly"
          ? {
              daysOfWeek:
                newEventRepeatDays.length > 0
                  ? newEventRepeatDays
                  : [parseDate(startDate).getDay()],
            }
          : {}),
      };
    }

    try {
      setSaving(true);

      await addDoc(collection(db, "houses", houseId, "events"), {
        type: newEventType,
        title,
        startDate,
        endDate,
        startTime,
        endTime,
        allDay: newEventAllDay,
        location: newEventLocation.trim(),
        // Reminders are always house-wide.
        visibility: isReminderForm ? "house" : newEventVisibility,
        roommateId: user.uid, // creator
        recurrence,
        createdAt: serverTimestamp(),
      });

      setModalVisible(false);
      resetForm();
    } catch (error) {
      console.error("ADD EVENT ERROR:", error);
      Alert.alert("Error", "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // DELETE EVENT
  // Personal events: only the owner. Reminders: anyone in the house.
  // --------------------------------------------------

  const deleteEvent = async (event: CalendarEvent) => {
    if (!houseId || !user) return;
    if (event.type === "event" && event.roommateId !== user.uid) return;

    const noun = event.type === "reminder" ? "reminder" : "event";

    const confirmed = await confirmAction(
      event.recurrence
        ? `Delete "${event.title}"? This removes every repeat of it, not just this one.`
        : `Delete this ${noun}, "${event.title}"? This can't be undone.`
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "houses", houseId, "events", event.id));
    } catch (error) {
      console.error("DELETE EVENT ERROR:", error);
      Alert.alert("Error", "Could not delete.");
    }
  };

  // --------------------------------------------------
  // CALENDAR FEED (ICS LINK)
  // --------------------------------------------------

  const feedHttpsUrl = feedToken ? `${FEED_BASE_URL}/${feedToken}.ics` : "";
  const feedWebcalUrl = feedHttpsUrl.replace(/^https:/, "webcal:");

  const createFeedToken = async () => {
    if (!user || feedBusy) return;

    try {
      setFeedBusy(true);

      const token = (Crypto.randomUUID() + Crypto.randomUUID()).replace(
        /-/g,
        ""
      );

      await setDoc(doc(db, "calendarFeeds", token), { uid: user.uid });
      await setDoc(
        doc(db, "users", user.uid),
        { calendarToken: token },
        { merge: true }
      );

      // Invalidate the old link only after the new one exists.
      if (feedToken) {
        await deleteDoc(doc(db, "calendarFeeds", feedToken));
      }

      setFeedToken(token);
    } catch (error) {
      console.error("CREATE FEED TOKEN ERROR:", error);
      Alert.alert("Error", "Could not create your calendar link.");
    } finally {
      setFeedBusy(false);
    }
  };

  const regenerateFeedToken = async () => {
    const ok = await confirmAction(
      "Make a new link? The old one stops working, so you'll need to re-add it to your calendar app.",
      "Make new link"
    );
    if (ok) createFeedToken();
  };

  const copyFeedLink = async () => {
    await Clipboard.setStringAsync(feedHttpsUrl);
    Alert.alert(
      "Copied",
      "Paste it into Google Calendar → Other calendars → From URL."
    );
  };

  // --------------------------------------------------
  // CALENDAR THEME
  // --------------------------------------------------

  const calendarTheme = {
    calendarBackground: COLORS.card,
    backgroundColor: COLORS.card,
    todayTextColor: COLORS.accent,
    arrowColor: COLORS.accent,
    monthTextColor: COLORS.title,
    dayTextColor: COLORS.title,
    textDisabledColor: COLORS.line,
    textSectionTitleColor: COLORS.muted,
    selectedDayTextColor: "#FFFFFF",
    textDayFontWeight: "600" as const,
    textMonthFontWeight: "800" as const,
    textDayHeaderFontWeight: "700" as const,
    textMonthFontSize: 20,
  };

  if (loadingHouse) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </SafeAreaView>
    );
  }

  if (!houseId) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.emptyTitle}>No house yet</Text>
        <Text style={styles.emptyText}>
          Join or create a house before using the shared calendar.
        </Text>
      </SafeAreaView>
    );
  }

  const agendaLabel =
    selectedDate === today ? "Today" : formatDayLabel(selectedDate);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Calendar</Text>
            <Text style={styles.subtitle}>Keep track of everyone's schedule</Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
            onPress={openAddEvent}
          >
            <Text style={styles.addButtonPlus}>+</Text>
            <Text style={styles.addButtonText}>Add New</Text>
          </Pressable>
        </View>

        {/* ADD TO MY CALENDAR */}
        <Pressable
          style={({ pressed }) => [styles.syncButton, pressed && styles.pressed]}
          onPress={() => setFeedModalVisible(true)}
        >
          <Text style={styles.syncButtonText}>📅 Add to my calendar</Text>
        </Pressable>

        {/* RIGHT NOW */}
        {roommates.length > 0 && (
          <View style={styles.rightNowCard}>
            <Text style={styles.rightNowTitle}>Right Now</Text>

            {rightNowStatuses.map(({ roommate, awayEvent }) => (
              <View key={roommate.id} style={styles.rightNowRow}>
                <View style={styles.rightNowLeft}>
                  <View
                    style={[styles.colorDot, { backgroundColor: roommate.color }]}
                  />
                  <Text style={styles.rightNowName}>{roommate.name}</Text>
                </View>

                {awayEvent ? (
                  <View style={styles.awayChip}>
                    <Text style={styles.awayChipText}>
                      Away • {awayEvent.title}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.homeChip}>
                    <Text style={styles.homeChipText}>Home</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* CALENDAR */}
        <View style={styles.calendarContainer}>
          <Calendar
            current={selectedDate}
            onDayPress={(day) => setSelectedDate(day.dateString)}
            onMonthChange={(m) => setVisibleMonth(m.dateString.slice(0, 7))}
            markingType="multi-dot"
            markedDates={markedDates}
            theme={calendarTheme}
          />
        </View>

        {/* AGENDA FOR SELECTED DAY */}
        <View style={styles.eventSection}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{agendaLabel}</Text>

            {agendaOccurrences.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{agendaOccurrences.length}</Text>
              </View>
            )}

            {selectedDate !== today && (
              <Pressable
                style={styles.jumpTodayButton}
                onPress={() => setSelectedDate(today)}
              >
                <Text style={styles.jumpTodayText}>Today</Text>
              </Pressable>
            )}
          </View>

          {agendaOccurrences.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardTitle}>Nothing scheduled</Text>
              <Text style={styles.emptyText}>
                Tap "+ Add New" to put an event or reminder on the calendar.
              </Text>
            </View>
          ) : (
            agendaOccurrences.map(({ event, occurrenceStart }) => {
              const isReminder = event.type === "reminder";
              const roommate = roommates.find((r) => r.id === event.roommateId);
              const isOwner = event.roommateId === user?.uid;
              const canDelete = isReminder || isOwner;
              const isMultiDay = event.startDate !== event.endDate;

              return (
                <View
                  key={`${event.id}-${occurrenceStart}`}
                  style={styles.eventCard}
                >
                  <View
                    style={[
                      styles.eventColor,
                      {
                        backgroundColor: isReminder
                          ? REMINDER_COLOR
                          : roommate?.color || COLORS.line,
                      },
                    ]}
                  />

                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle}>
                      {isReminder ? "🔔 " : ""}
                      {event.title}
                    </Text>

                    <Text style={styles.eventDetails}>
                      {event.allDay
                        ? "All day"
                        : `${formatTime12(event.startTime)} – ${formatTime12(
                            event.endTime
                          )}`}
                    </Text>

                    {isMultiDay && (
                      <Text style={styles.eventDetails}>
                        {formatShortDate(event.startDate)} –{" "}
                        {formatShortDate(event.endDate)}
                      </Text>
                    )}

                    {event.location ? (
                      <Text style={styles.eventDetails}>📍 {event.location}</Text>
                    ) : null}

                    <Text style={styles.eventOwner}>
                      {isReminder
                        ? `Reminder${
                            roommate ? ` • added by ${roommate.name}` : ""
                          }`
                        : roommate?.name || "Roommate"}
                      {!isReminder && event.visibility === "private"
                        ? " • Only me"
                        : ""}
                      {event.recurrence
                        ? ` • Repeats ${event.recurrence.frequency}`
                        : ""}
                    </Text>
                  </View>

                  {canDelete && (
                    <Pressable
                      style={({ pressed }) => [
                        styles.deleteButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => deleteEvent(event)}
                    >
                      <Text style={styles.deleteButtonText}>Delete</Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ADD EVENT / REMINDER MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            style={styles.modal}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalTitle}>
              {isReminderForm ? "Add Reminder" : "Add Event"}
            </Text>

            {/* TYPE */}
            <Text style={styles.inputLabel}>Type</Text>
            <View style={styles.segmented}>
              <Pressable
                style={[
                  styles.segmentButton,
                  !isReminderForm && styles.segmentButtonActive,
                ]}
                onPress={() => setNewEventType("event")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    !isReminderForm && styles.segmentTextActive,
                  ]}
                >
                  My event
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.segmentButton,
                  isReminderForm && styles.segmentButtonActive,
                ]}
                onPress={() => setNewEventType("reminder")}
              >
                <Text
                  style={[
                    styles.segmentText,
                    isReminderForm && styles.segmentTextActive,
                  ]}
                >
                  Reminder
                </Text>
              </Pressable>
            </View>
            <Text style={styles.helperText}>
              {isReminderForm
                ? "Reminders are for the whole house — not tied to anyone, and they won't show anyone as away."
                : "Events are yours — they show you as away in Right Now while they're happening."}
            </Text>

            <Text style={styles.inputLabel}>
              {isReminderForm ? "Reminder" : "Event name"}
            </Text>
            <TextInput
              style={styles.input}
              value={newEventTitle}
              onChangeText={setNewEventTitle}
              placeholder={
                isReminderForm ? "e.g. Trash day" : "e.g. Class"
              }
              placeholderTextColor={COLORS.muted}
            />

            <View style={styles.timeRow}>
              <View style={styles.timeInputContainer}>
                <Text style={styles.inputLabel}>Start date</Text>
                <TextInput
                  style={styles.input}
                  value={newEventStartDate}
                  onChangeText={setNewEventStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.timeInputContainer}>
                <Text style={styles.inputLabel}>End date (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={newEventEndDate}
                  onChangeText={setNewEventEndDate}
                  placeholder="Same as start"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="none"
                />
              </View>
            </View>

            {/* ALL DAY TOGGLE */}
            <Text style={styles.inputLabel}>Time</Text>
            <View style={styles.segmented}>
              <Pressable
                style={[
                  styles.segmentButton,
                  !newEventAllDay && styles.segmentButtonActive,
                ]}
                onPress={() => setNewEventAllDay(false)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    !newEventAllDay && styles.segmentTextActive,
                  ]}
                >
                  Specific time
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.segmentButton,
                  newEventAllDay && styles.segmentButtonActive,
                ]}
                onPress={() => {
                  setNewEventAllDay(true);
                  setActiveTimePicker(null);
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    newEventAllDay && styles.segmentTextActive,
                  ]}
                >
                  All day
                </Text>
              </Pressable>
            </View>

            {!newEventAllDay && (
              <>
                <View style={styles.timeRow}>
                  <View style={styles.timeInputContainer}>
                    <Text style={styles.inputLabel}>Start time</Text>
                    <Pressable
                      style={[
                        styles.timeButton,
                        activeTimePicker === "start" && styles.timeButtonActive,
                      ]}
                      onPress={() => toggleTimePicker("start")}
                    >
                      <Text style={styles.timeButtonText}>
                        {formatTime12(newEventStartTime)}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.timeInputContainer}>
                    <Text style={styles.inputLabel}>End time</Text>
                    <Pressable
                      style={[
                        styles.timeButton,
                        activeTimePicker === "end" && styles.timeButtonActive,
                      ]}
                      onPress={() => toggleTimePicker("end")}
                    >
                      <Text style={styles.timeButtonText}>
                        {formatTime12(newEventEndTime)}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {activeTimePicker === "start" && (
                  <TimePicker
                    value={newEventStartTime}
                    onChange={setNewEventStartTime}
                  />
                )}
                {activeTimePicker === "end" && (
                  <TimePicker
                    value={newEventEndTime}
                    onChange={setNewEventEndTime}
                  />
                )}
              </>
            )}

            <Text style={styles.inputLabel}>Location</Text>
            <TextInput
              style={styles.input}
              value={newEventLocation}
              onChangeText={setNewEventLocation}
              placeholder="Optional"
              placeholderTextColor={COLORS.muted}
            />

            {/* VISIBILITY (personal events only — reminders are always house-wide) */}
            {!isReminderForm && (
              <>
                <Text style={styles.inputLabel}>Visible to</Text>
                <View style={styles.segmented}>
                  <Pressable
                    style={[
                      styles.segmentButton,
                      newEventVisibility === "house" &&
                        styles.segmentButtonActive,
                    ]}
                    onPress={() => setNewEventVisibility("house")}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        newEventVisibility === "house" &&
                          styles.segmentTextActive,
                      ]}
                    >
                      House
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.segmentButton,
                      newEventVisibility === "private" &&
                        styles.segmentButtonActive,
                    ]}
                    onPress={() => setNewEventVisibility("private")}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        newEventVisibility === "private" &&
                          styles.segmentTextActive,
                      ]}
                    >
                      Only me
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.helperText}>
                  House events are what let roommates see you're out — e.g.
                  "Kate @ Class".
                </Text>
              </>
            )}

            {/* REPEAT */}
            <Text style={styles.inputLabel}>Repeat</Text>
            <View style={styles.segmentedWrap}>
              {(["none", "daily", "weekly", "monthly"] as const).map((freq) => (
                <Pressable
                  key={freq}
                  style={[
                    styles.segmentButtonSmall,
                    newEventRepeat === freq && styles.segmentButtonActive,
                  ]}
                  onPress={() => setNewEventRepeat(freq)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      newEventRepeat === freq && styles.segmentTextActive,
                    ]}
                  >
                    {freq === "none"
                      ? "None"
                      : freq.charAt(0).toUpperCase() + freq.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>

            {newEventRepeat !== "none" && (
              <>
                <View style={styles.timeRow}>
                  <View style={styles.timeInputContainer}>
                    <Text style={styles.inputLabel}>
                      Every (
                      {newEventRepeat === "daily"
                        ? "days"
                        : newEventRepeat === "weekly"
                        ? "weeks"
                        : "months"}
                      )
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={newEventRepeatInterval}
                      onChangeText={setNewEventRepeatInterval}
                      placeholder="1"
                      placeholderTextColor={COLORS.muted}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={styles.timeInputContainer}>
                    <Text style={styles.inputLabel}>Repeat until</Text>
                    <TextInput
                      style={styles.input}
                      value={newEventRepeatUntil}
                      onChangeText={setNewEventRepeatUntil}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={COLORS.muted}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {newEventRepeat === "weekly" && (
                  <>
                    <Text style={styles.inputLabel}>On these days</Text>
                    <View style={styles.weekdayRow}>
                      {WEEKDAY_LABELS.map((label, index) => (
                        <Pressable
                          key={index}
                          style={[
                            styles.weekdayChip,
                            newEventRepeatDays.includes(index) &&
                              styles.weekdayChipActive,
                          ]}
                          onPress={() => toggleRepeatDay(index)}
                        >
                          <Text
                            style={[
                              styles.weekdayChipText,
                              newEventRepeatDays.includes(index) &&
                                styles.weekdayChipTextActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}

            <View style={styles.modalButtonRow}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.saveButton,
                  !newEventTitle.trim() && styles.saveButtonDisabled,
                ]}
                onPress={addEvent}
                disabled={saving || !newEventTitle.trim()}
              >
                {saving ? (
                  <ActivityIndicator color={COLORS.lavenderText} />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {isReminderForm ? "Save Reminder" : "Save Event"}
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD TO MY CALENDAR MODAL */}
      <Modal
        visible={feedModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFeedModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modal}
            contentContainerStyle={styles.modalContent}
          >
            <Text style={styles.modalTitle}>Add to my calendar</Text>
            <Text style={styles.helperTextBlock}>
              HomeBase events show up in your own calendar automatically. Add
              the link once and you're done. Your private events only appear in
              your own link.
            </Text>

            {!feedToken ? (
              <Pressable
                style={[styles.saveButton, styles.feedAction]}
                onPress={createFeedToken}
                disabled={feedBusy}
              >
                {feedBusy ? (
                  <ActivityIndicator color={COLORS.lavenderText} />
                ) : (
                  <Text style={styles.saveButtonText}>Create my link</Text>
                )}
              </Pressable>
            ) : (
              <>
                <View style={styles.linkBox}>
                  <Text style={styles.linkText} numberOfLines={3} selectable>
                    {feedHttpsUrl}
                  </Text>
                </View>

                {Platform.OS === "ios" && (
                  <Pressable
                    style={[styles.saveButton, styles.feedAction]}
                    onPress={() => Linking.openURL(feedWebcalUrl)}
                  >
                    <Text style={styles.saveButtonText}>
                      Add to Apple Calendar
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  style={[styles.saveButton, styles.feedAction]}
                  onPress={() =>
                    Linking.openURL(
                      `https://calendar.google.com/calendar/r?cid=${feedWebcalUrl}`
                    )
                  }
                >
                  <Text style={styles.saveButtonText}>
                    Add to Google Calendar
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.cancelButton, styles.feedAction]}
                  onPress={copyFeedLink}
                >
                  <Text style={styles.cancelButtonText}>Copy link</Text>
                </Pressable>

                <Text style={styles.helperTextBlock}>
                  Google only lets you add by link on the website
                  (calendar.google.com → Other calendars → + → From URL).
                  Google refreshes these every several hours, so new events can
                  take a while to show up there. Apple is faster.
                </Text>

                <Pressable onPress={regenerateFeedToken} disabled={feedBusy}>
                  <Text style={styles.regenText}>
                    Link leaked? Make a new one
                  </Text>
                </Pressable>
              </>
            )}

            <Pressable
              style={[styles.cancelButton, styles.feedAction]}
              onPress={() => setFeedModalVisible(false)}
            >
              <Text style={styles.cancelButtonText}>Close</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingBottom: 140 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
    padding: 28,
  },
  pressed: { opacity: 0.75 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 20,
  },
  headerText: { flex: 1, paddingRight: 12 },
  title: { fontSize: 30, fontWeight: "700", color: COLORS.title },
  subtitle: { fontSize: 14, color: COLORS.subtitle, marginTop: 4 },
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
  addButtonPlus: { fontSize: 22, lineHeight: 23, color: COLORS.lavenderText },
  addButtonText: { fontSize: 13, fontWeight: "700", color: COLORS.lavenderText },

  // ADD TO MY CALENDAR
  syncButton: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: COLORS.skyBlue,
    borderRadius: 13,
    paddingVertical: 12,
    alignItems: "center",
  },
  syncButtonText: { fontSize: 14, fontWeight: "700", color: COLORS.skyBlueText },
  helperTextBlock: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.muted,
    marginBottom: 16,
  },
  linkBox: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  linkText: { fontSize: 12, color: COLORS.body },
  feedAction: { flex: 0, width: "100%", marginBottom: 10 },
  regenText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.badgeText,
    textAlign: "center",
    marginVertical: 12,
  },

  rightNowCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
  },
  rightNowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.title,
    marginBottom: 12,
  },
  rightNowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  rightNowLeft: { flexDirection: "row", alignItems: "center" },
  colorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  rightNowName: { fontSize: 15, fontWeight: "600", color: COLORS.body },
  awayChip: {
    backgroundColor: COLORS.badgeBg,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  awayChipText: { fontSize: 12, fontWeight: "700", color: COLORS.badgeText },
  homeChip: {
    backgroundColor: COLORS.mint,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  homeChipText: { fontSize: 12, fontWeight: "700", color: COLORS.mintText },

  calendarContainer: {
    marginHorizontal: 20,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 10,
    overflow: "hidden",
  },

  eventSection: { marginHorizontal: 20, marginTop: 28 },
  sectionRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: COLORS.title },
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
  badgeText: { fontSize: 13, fontWeight: "700", color: COLORS.badgeText },
  jumpTodayButton: {
    marginLeft: "auto",
    backgroundColor: COLORS.chip,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  jumpTodayText: { fontSize: 13, fontWeight: "700", color: COLORS.title },

  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  eventColor: { width: 5, alignSelf: "stretch", borderRadius: 4, marginRight: 12 },
  eventInfo: { flex: 1 },
  eventTitle: { fontSize: 16, fontWeight: "700", color: COLORS.title, marginBottom: 4 },
  eventDetails: { fontSize: 13, lineHeight: 19, color: COLORS.body, marginTop: 2 },
  eventOwner: { fontSize: 12, color: COLORS.muted, marginTop: 5 },
  deleteButton: {
    backgroundColor: COLORS.badgeBg,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginLeft: 8,
  },
  deleteButtonText: { color: COLORS.badgeText, fontSize: 13, fontWeight: "700" },

  emptyCard: { backgroundColor: COLORS.card, borderRadius: 16, padding: 20 },
  emptyCardTitle: { fontSize: 18, fontWeight: "700", color: COLORS.title, marginBottom: 6 },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.title,
    textAlign: "center",
    marginBottom: 8,
  },
  emptyText: { fontSize: 15, lineHeight: 21, color: COLORS.subtitle, textAlign: "center" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(74, 68, 88, 0.35)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
  },
  modalContent: { padding: 24, paddingBottom: 36 },
  modalTitle: { fontSize: 22, fontWeight: "700", color: COLORS.title, marginBottom: 20 },

  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.subtitle,
    marginBottom: 8,
    marginLeft: 4,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: -10,
    marginBottom: 16,
    marginLeft: 4,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 54,
    fontSize: 16,
    color: COLORS.title,
    marginBottom: 16,
    backgroundColor: COLORS.card,
  },
  timeRow: { flexDirection: "row", gap: 12 },
  timeInputContainer: { flex: 1 },

  // 12-hour time picker
  timeButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 54,
    justifyContent: "center",
    marginBottom: 16,
    backgroundColor: COLORS.card,
  },
  timeButtonActive: { borderColor: COLORS.accent },
  timeButtonText: { fontSize: 16, fontWeight: "600", color: COLORS.title },
  pickerPanel: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 16,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.subtitle,
    marginBottom: 8,
    marginLeft: 2,
  },
  pickerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  pickerChip: {
    width: 46,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerChipActive: { backgroundColor: COLORS.skyBlue },
  pickerChipText: { fontSize: 15, fontWeight: "600", color: COLORS.subtitle },
  pickerChipTextActive: { color: COLORS.skyBlueText, fontWeight: "700" },

  segmented: {
    flexDirection: "row",
    backgroundColor: COLORS.chip,
    borderRadius: 13,
    padding: 4,
    marginBottom: 16,
  },
  segmentedWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: COLORS.chip,
    borderRadius: 13,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentButtonSmall: {
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentButtonActive: { backgroundColor: COLORS.skyBlue },
  segmentText: { fontSize: 14, color: COLORS.subtitle, fontWeight: "600" },
  segmentTextActive: { color: COLORS.skyBlueText, fontWeight: "700" },

  weekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  weekdayChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayChipActive: { backgroundColor: COLORS.lavender },
  weekdayChipText: { fontSize: 14, fontWeight: "700", color: COLORS.subtitle },
  weekdayChipTextActive: { color: COLORS.lavenderText },

  modalButtonRow: { flexDirection: "row", gap: 12, marginTop: 6 },
  cancelButton: {
    flex: 1,
    backgroundColor: COLORS.chip,
    borderRadius: 13,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: { color: COLORS.subtitle, fontSize: 15, fontWeight: "700" },
  saveButton: {
    flex: 1,
    backgroundColor: COLORS.lavender,
    borderRadius: 13,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { color: COLORS.lavenderText, fontSize: 15, fontWeight: "700" },
});