/**
 * The extra "about you" fields individual verification needs (VolunteerVerificationDto, Dec 2026).
 * The backend's enum values are case-sensitive, so the UI only ever sends these exact strings;
 * people see the labels.
 */

export const GENDERS = ["Male", "Female"] as const;
export type Gender = typeof GENDERS[number];

export const EDUCATION_LEVELS = [
  { value: "Basic", label: "Basic (primary or junior secondary)" },
  { value: "Secondary", label: "Secondary (SSCE, WAEC or NECO)" },
  { value: "OND_HND", label: "OND or HND" },
  { value: "BSC", label: "Bachelor's degree" },
  { value: "MASTERS", label: "Master's degree" },
  { value: "Doctorate", label: "Doctorate (PhD)" },
] as const;
export type EducationLevel = typeof EDUCATION_LEVELS[number]["value"];

export const EMPLOYMENT_LEVELS = [
  { value: "Employed", label: "Employed" },
  { value: "Self_Employed", label: "Self-employed" },
  { value: "Entrepreneur", label: "Entrepreneur or business owner" },
  { value: "Student", label: "Student" },
  { value: "Unemployed", label: "Unemployed" },
  { value: "Retired", label: "Retired" },
] as const;
export type EmploymentLevel = typeof EMPLOYMENT_LEVELS[number]["value"];

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (values as readonly string[]).includes(value);

export const isGender = (value: unknown): value is Gender => isOneOf(GENDERS, value);
export const isEducationLevel = (value: unknown): value is EducationLevel => isOneOf(EDUCATION_LEVELS.map((level) => level.value), value);
export const isEmploymentLevel = (value: unknown): value is EmploymentLevel => isOneOf(EMPLOYMENT_LEVELS.map((level) => level.value), value);

/** Date of birth as typed: day and year as text, month as "1".."12" (all "" until chosen) */
export type DateParts = { day: string; month: string; year: string };
export const EMPTY_DATE: DateParts = { day: "", month: "", year: "" };

const OLDEST_YEAR = 1900;

/**
 * Checks a date of birth and returns either the error to show or the date as YYYY-MM-DD, the format the API expects.
 * `today` is a parameter so the rule is testable.
 */
export function checkDateOfBirth(parts: DateParts, today = new Date()): { error: string } | { iso: string } {
  const day = parts.day.trim();
  const month = parts.month.trim();
  const year = parts.year.trim();
  if (!day && !month && !year) return { error: "Enter your date of birth." };
  const missing = [!day && "day", !month && "month", !year && "year"].filter(Boolean);
  if (missing.length) return { error: `Your date of birth must include a ${missing.join(" and ")}.` };
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) {
    return { error: "Enter a real date, for example 12 April 1995." };
  }
  const d = Number(day), m = Number(month), y = Number(year);
  // Built in UTC so a time zone can't shift it to the day before
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return { error: "Enter a real date, for example 12 April 1995." };
  }
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (date.getTime() >= todayUtc) return { error: "Your date of birth must be in the past." };
  if (y < OLDEST_YEAR) return { error: `Enter a year from ${OLDEST_YEAR} onwards.` };
  return { iso: `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
}
