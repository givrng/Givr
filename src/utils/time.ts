/**
 * Times of day for attendance hours. The API stores them as free text, and two formats exist:
 *  - initiatives send 24-hour "HH:mm" ("14:30")
 *  - organisation projects send 12-hour "hh:mm AM/PM" ("02:30 PM")
 * Older organisation data can also look like "14:30 PM" (a 24-hour time with a suffix), so parsing is lenient.
 */

export type Period = "AM" | "PM";

export interface TimeOfDay {
  /** 0–23 */
  hours: number;
  /** 0–59 */
  minutes: number;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Reads "HH:mm", "HH:mm:ss", "h:mm AM" or "14:30 PM". Returns null for anything else */
export function parseTime(raw?: string | null): TimeOfDay | null {
  const match = raw?.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase() as Period | undefined;
  if (minutes > 59 || hours > 23) return null;
  // A suffix only means something on a 12-hour clock; "14:30 PM" is already 24-hour
  if (period && hours >= 1 && hours <= 12) {
    if (period === "AM" && hours === 12) hours = 0;
    if (period === "PM" && hours !== 12) hours += 12;
  }
  return { hours, minutes };
}

/** 24-hour "HH:mm", e.g. "14:30" */
export const toTime24 = ({ hours, minutes }: TimeOfDay) => `${pad(hours)}:${pad(minutes)}`;

/** 12-hour parts for a picker: hour 1–12 and AM/PM */
export const to12Hour = ({ hours, minutes }: TimeOfDay) => ({
  hour: hours % 12 === 0 ? 12 : hours % 12,
  minutes,
  period: (hours < 12 ? "AM" : "PM") as Period,
});

/** Builds a time from 12-hour picker parts */
export const from12Hour = (hour: number, minutes: number, period: Period): TimeOfDay => ({
  hours: (hour % 12) + (period === "PM" ? 12 : 0),
  minutes,
});

/** 12-hour "hh:mm AM", the format organisation projects already use */
export const toTime12 = (time: TimeOfDay) => {
  const { hour, minutes, period } = to12Hour(time);
  return `${pad(hour)}:${pad(minutes)} ${period}`;
};

/** For display: "9:00 AM". Anything unreadable is shown as it came */
export function formatTime(raw?: string | null): string {
  const time = parseTime(raw);
  if (!time) return raw?.trim() ?? "";
  const { hour, minutes, period } = to12Hour(time);
  return `${hour}:${pad(minutes)} ${period}`;
}

/** For display: "9:00 AM – 3:00 PM", or "" when either end is missing */
export function formatTimeRange(from?: string | null, to?: string | null): string {
  if (!from || !to) return "";
  return `${formatTime(from)} – ${formatTime(to)}`;
}
