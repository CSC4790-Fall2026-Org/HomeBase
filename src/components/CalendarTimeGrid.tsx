import { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

type Roommate = {
  id: string;
  name: string;
  color: string;
};

export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  allDay?: boolean;
  roommateId: string;
};

type CalendarTimeGridProps = {
  dates: string[];
  events: CalendarEvent[];
  roommates: Roommate[];
  currentUserId?: string;
  onDeleteEvent: (event: CalendarEvent) => void;
};

const START_HOUR = 7;
const END_HOUR = 24;
const HOUR_HEIGHT = 70;
const TIME_COLUMN_WIDTH = 58;
const WEEK_DAY_WIDTH = 150;
// Leaves room for the calendar's own horizontal margins (see
// CalendarScreen's calendarContainer, which has marginHorizontal: 16).
const CONTAINER_HORIZONTAL_PADDING = 32;

const TOTAL_HEIGHT =
  (END_HOUR - START_HOUR) * HOUR_HEIGHT;

function timeToMinutes(time: string | undefined) {
  if (!time) {
    return 0;
  }

  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

function formatHour(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour} ${suffix}`;
}

function formatDayHeader(dateString: string) {
  const date = new Date(`${dateString}T12:00:00`);

  return {
    day: date.toLocaleDateString(undefined, {
      weekday: "short",
    }),
    number: date.getDate(),
  };
}

function isToday(dateString: string) {
  const today = new Date();

  const todayString =
    `${today.getFullYear()}-` +
    `${String(today.getMonth() + 1).padStart(2, "0")}-` +
    `${String(today.getDate()).padStart(2, "0")}`;

  return todayString === dateString;
}

export default function CalendarTimeGrid({
  dates,
  events,
  roommates,
  currentUserId,
  onDeleteEvent,
}: CalendarTimeGridProps) {
  const { width: windowWidth } = useWindowDimensions();

  const isSingleDay = dates.length === 1;

  // Week view keeps a fixed per-day width so the row is wider than the
  // screen and scrolls horizontally. Day view instead fills whatever
  // width is left next to the time gutter, so there's no dead space.
  const dayWidth = isSingleDay
    ? Math.max(
        windowWidth - TIME_COLUMN_WIDTH - CONTAINER_HORIZONTAL_PADDING,
        0
      )
    : WEEK_DAY_WIDTH;

  const visibleEvents = useMemo(() => {
    return events.filter((event) =>
      dates.includes(event.date)
    );
  }, [events, dates]);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        scrollEnabled={!isSingleDay}
        showsHorizontalScrollIndicator={!isSingleDay}
        nestedScrollEnabled
      >
        <View style={isSingleDay ? { width: "100%" } : undefined}>
          {/* Day headers */}
          <View style={styles.headerRow}>
            <View
              style={[
                styles.timeHeader,
                {
                  width: TIME_COLUMN_WIDTH,
                },
              ]}
            />

            {dates.map((date) => {
              const header = formatDayHeader(date);

              return (
                <View
                  key={date}
                  style={[
                    styles.dayHeader,
                    {
                      width: dayWidth,
                    },
                    isToday(date) &&
                      styles.todayHeader,
                  ]}
                >
                  <Text style={styles.dayHeaderText}>
                    {header.day}
                  </Text>

                  <View
                    style={[
                      styles.dayNumberCircle,
                      isToday(date) &&
                        styles.todayNumberCircle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        isToday(date) &&
                          styles.todayNumber,
                      ]}
                    >
                      {header.number}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Calendar body */}
          <ScrollView
            style={styles.verticalScroll}
            contentContainerStyle={{
              height: TOTAL_HEIGHT,
            }}
            showsVerticalScrollIndicator
            nestedScrollEnabled
          >
            <View style={styles.gridRow}>
              {/* Time labels */}
              <View
                style={[
                  styles.timeColumn,
                  {
                    width: TIME_COLUMN_WIDTH,
                  },
                ]}
              >
                {Array.from(
                  { length: END_HOUR - START_HOUR },
                  (_, index) => {
                    const hour =
                      START_HOUR + index;

                    return (
                      <View
                        key={hour}
                        style={[
                          styles.timeLabelRow,
                          {
                            height:
                              HOUR_HEIGHT,
                          },
                        ]}
                      >
                        <Text
                          style={styles.timeLabel}
                        >
                          {formatHour(hour)}
                        </Text>
                      </View>
                    );
                  }
                )}
              </View>

              {/* Day columns */}
              {dates.map((date) => {
                const dayEvents =
                  visibleEvents.filter(
                    (event) =>
                      event.date === date
                  );

                return (
                  <View
                    key={date}
                    style={[
                      styles.dayColumn,
                      {
                        width: dayWidth,
                        height: TOTAL_HEIGHT,
                      },
                    ]}
                  >
                    {/* Hour lines */}
                    {Array.from(
                      {
                        length:
                          END_HOUR - START_HOUR,
                      },
                      (_, index) => (
                        <View
                          key={index}
                          style={[
                            styles.hourLine,
                            {
                              top:
                                index *
                                HOUR_HEIGHT,
                            },
                          ]}
                        />
                      )
                    )}

                    {/* Half-hour lines */}
                    {Array.from(
                      {
                        length:
                          END_HOUR - START_HOUR,
                      },
                      (_, index) => (
                        <View
                          key={`half-${index}`}
                          style={[
                            styles.halfHourLine,
                            {
                              top:
                                index *
                                  HOUR_HEIGHT +
                                HOUR_HEIGHT / 2,
                            },
                          ]}
                        />
                      )
                    )}

                    {dayEvents.map((event) => {
                      const roommate =
                        roommates.find(
                          (person) =>
                            person.id ===
                            event.roommateId
                        );

                      if (!roommate) {
                        return null;
                      }

                      const startMinutes =
                        timeToMinutes(
                          event.startTime
                        );

                      const endMinutes =
                        timeToMinutes(
                          event.endTime
                        );

                      const startOffset =
                        Math.max(
                          0,
                          startMinutes -
                            START_HOUR * 60
                        );

                      const duration = Math.max(
                        30,
                        endMinutes -
                          startMinutes
                      );

                      const top =
                        (startOffset / 60) *
                        HOUR_HEIGHT;

                      const height =
                        (duration / 60) *
                        HOUR_HEIGHT;

                      const isMine =
                        event.roommateId ===
                        currentUserId;

                      return (
                        <Pressable
                          key={event.id}
                          onLongPress={() => {
                            if (isMine) {
                              onDeleteEvent(event);
                            }
                          }}
                          style={[
                            styles.event,
                            {
                              top,
                              height: Math.max(
                                35,
                                height
                              ),
                              backgroundColor:
                                roommate.color,
                            },
                          ]}
                        >
                          <Text
                            style={styles.eventTitle}
                            numberOfLines={2}
                          >
                            {event.title}
                          </Text>

                          {event.startTime && (
                            <Text
                              style={styles.eventTime}
                            >
                              {formatDisplayTime(
                                event.startTime
                              )}
                              {event.endTime
                                ? ` - ${formatDisplayTime(
                                    event.endTime
                                  )}`
                                : ""}
                            </Text>
                          )}

                          {!!event.location && (
                            <Text
                              style={styles.eventLocation}
                              numberOfLines={1}
                            >
                              📍 {event.location}
                            </Text>
                          )}

                          <Text
                            style={styles.eventRoommate}
                            numberOfLines={1}
                          >
                            {roommate.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </ScrollView>

      <Text style={styles.deleteHint}>
        Press and hold your own event to delete it.
      </Text>
    </View>
  );
}

function formatDisplayTime(time: string) {
  const [hours, minutes] = time
    .split(":")
    .map(Number);

  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(
    2,
    "0"
  )} ${suffix}`;
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
  },

  headerRow: {
    flexDirection: "row",
    height: 72,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5E5",
  },

  timeHeader: {
    backgroundColor: "#FFFFFF",
  },

  dayHeader: {
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 1,
    borderLeftColor: "#E5E5E5",
  },

  todayHeader: {
    backgroundColor: "#FAFAFA",
  },

  dayHeaderText: {
    fontSize: 12,
    color: "#666666",
    fontWeight: "600",
    textTransform: "uppercase",
  },

  dayNumberCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 3,
  },

  todayNumberCircle: {
    backgroundColor: "#000000",
  },

  dayNumber: {
    fontSize: 18,
    fontWeight: "600",
  },

  todayNumber: {
    color: "#FFFFFF",
  },

  verticalScroll: {
    height: 650,
  },

  gridRow: {
    flexDirection: "row",
  },

  timeColumn: {
    backgroundColor: "#FFFFFF",
  },

  timeLabelRow: {
    alignItems: "flex-end",
    paddingRight: 8,
  },

  timeLabel: {
    fontSize: 11,
    color: "#777777",
    marginTop: -7,
  },

  dayColumn: {
    position: "relative",
    borderLeftWidth: 1,
    borderLeftColor: "#E5E5E5",
  },

  hourLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: "#E5E5E5",
  },

  halfHourLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: "#F3F3F3",
  },

  event: {
    position: "absolute",
    left: 4,
    right: 4,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 5,
    overflow: "hidden",
    borderLeftWidth: 3,
    borderLeftColor: "#000000",
  },

  eventTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111111",
  },

  eventTime: {
    fontSize: 10,
    color: "#333333",
    marginTop: 2,
  },

  eventLocation: {
    fontSize: 10,
    color: "#333333",
    marginTop: 2,
  },

  eventRoommate: {
    fontSize: 10,
    color: "#555555",
    marginTop: 2,
  },

  deleteHint: {
    fontSize: 11,
    color: "#888888",
    textAlign: "center",
    paddingVertical: 8,
  },
});