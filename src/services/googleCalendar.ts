export type GoogleImportedEvent = {
  title: string;
  date: string; // "YYYY-MM-DD"
  startTime?: string; // "HH:mm" — omitted for all-day events
  endTime?: string; // "HH:mm"
  allDay: boolean;
  location: string;
  externalId: string;
};

const EVENTS_ENDPOINT =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toDateString(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toTimeString(d: Date) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function transformGoogleEvent(raw: any): GoogleImportedEvent | null {
  if (!raw.start) return null;

  // Google marks all-day events with "date" and timed events with "dateTime".
  const isAllDay = !!raw.start.date && !raw.start.dateTime;

  if (isAllDay) {
    return {
      title: raw.summary || "Untitled Event",
      date: raw.start.date,
      allDay: true,
      location: raw.location || "",
      externalId: raw.id,
    };
  }

  if (!raw.start.dateTime || !raw.end?.dateTime) {
    return null;
  }

  const start = new Date(raw.start.dateTime);
  const end = new Date(raw.end.dateTime);

  return {
    title: raw.summary || "Untitled Event",
    date: toDateString(start),
    startTime: toTimeString(start),
    endTime: toTimeString(end),
    allDay: false,
    location: raw.location || "",
    externalId: raw.id,
  };
}

// Pulls events from ~1 month ago to ~3 months ahead. Adjust the range
// if the household wants more history or a longer lookahead.
export async function fetchGoogleCalendarEvents(
  accessToken: string
): Promise<GoogleImportedEvent[]> {
  const now = new Date();
  const timeMin = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
  const timeMax = new Date(now.getFullYear(), now.getMonth() + 3, 1).toISOString();

  const url = new URL(EVENTS_ENDPOINT);
  url.searchParams.set("timeMin", timeMin);
  url.searchParams.set("timeMax", timeMax);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", "250");

  const response = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Google Calendar API error (${response.status}): ${body}`);
  }

  const data = await response.json();
  const items: any[] = data.items || [];

  return items
    .map(transformGoogleEvent)
    .filter((event): event is GoogleImportedEvent => event !== null);
}