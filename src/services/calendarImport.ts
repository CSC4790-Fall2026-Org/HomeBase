import ICAL from "ical.js";

export type ImportedCalendarEvent = {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  allDay: boolean;
  externalId: string;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function formatDate(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function formatTime(hour: number, minute: number) {
  return `${pad(hour)}:${pad(minute)}`;
}

function formatICALTime(time: ICAL.Time) {
  return {
    date: formatDate(time.year, time.month, time.day),
    time: formatTime(time.hour, time.minute),
  };
}

export function parseICSFile(contents: string): ImportedCalendarEvent[] {
  const jcalData = ICAL.parse(contents);
  const component = new ICAL.Component(jcalData);

  const vevents = component.getAllSubcomponents("vevent");

  return vevents
    .map((vevent) => {
      try {
        const event = new ICAL.Event(vevent);

        if (!event.startDate) {
          return null;
        }

        const start = formatICALTime(event.startDate);

        let endDate = event.endDate;

        if (!endDate) {
          endDate = event.startDate.clone();
          endDate.addDuration(
            ICAL.Duration.fromSeconds(60 * 60)
          );
        }

        const end = formatICALTime(endDate);

        const isAllDay =
          event.startDate.isDate ||
          !event.startDate.hour;

        return {
          title: event.summary || "Imported Event",
          date: start.date,
          startTime: isAllDay ? "00:00" : start.time,
          endTime: isAllDay ? "23:59" : end.time,
          location: event.location || "",
          allDay: isAllDay,
          externalId:
            event.uid ||
            `${event.summary}-${start.date}-${start.time}`,
        };
      } catch (error) {
        console.error("Could not parse calendar event:", error);
        return null;
      }
    })
    .filter(
      (event): event is ImportedCalendarEvent => event !== null
    );
}