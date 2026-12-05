import { useState } from "react";
import { from12Hour, parseTime, to12Hour, toTime24, type Period } from "../../utils/time";

/**
 * Time-of-day picker with an explicit AM/PM choice.
 *
 * Replaces <input type="time">, which follows the device's clock setting: on a 24-hour
 * device (common on Windows in Nigeria and the UK) it shows no AM/PM at all, and on phones
 * the AM/PM part is easy to miss. Here every user picks hour, minutes and AM or PM.
 *
 * Value in and out is 24-hour "HH:mm" (12-hour strings are read too). Until all three parts
 * are chosen the value is "", so a form's "required" check catches a missing AM/PM.
 */

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTE_STEPS = Array.from({ length: 12 }, (_, index) => index * 5);
const PERIODS: Period[] = ["AM", "PM"];

interface Parts {
  hour: number | null;
  minutes: number | null;
  period: Period | null;
}

const partsFrom = (value: string): Parts => {
  const time = parseTime(value);
  return time ? to12Hour(time) : { hour: null, minutes: null, period: null };
};

const pad = (value: number) => String(value).padStart(2, "0");

interface TimeSelectProps {
  /** 24-hour "HH:mm", or "" for none */
  value: string;
  onChange: (value: string) => void;
  /** Spoken name of the whole field, e.g. "Start time" */
  label: string;
  id?: string;
  invalid?: boolean;
  /** Visual variant: the initiative form's or the organization form's input style */
  variant?: "initiative" | "organization";
}

export const TimeSelect: React.FC<TimeSelectProps> = ({ value, onChange, label, id, invalid = false, variant = "initiative" }) => {
  const [parts, setParts] = useState<Parts>(() => partsFrom(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // The parent changed the value itself (an edit form was prefilled, or the form was reset): show it.
  // Our own picks record what they emitted in syncedValue, so they never land here.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setParts(partsFrom(value));
  }

  const update = (patch: Partial<Parts>) => {
    const next = { ...parts, ...patch };
    // Picking an hour first fills in ":00", the usual choice
    if (patch.hour != null && next.minutes === null) next.minutes = 0;
    setParts(next);
    const complete = next.hour !== null && next.minutes !== null && next.period !== null;
    const emitted = complete ? toTime24(from12Hour(next.hour!, next.minutes!, next.period!)) : "";
    setSyncedValue(emitted);
    if (emitted !== value) onChange(emitted);
  };

  // Keep an existing off-step minute (e.g. :07) selectable
  const minuteOptions = parts.minutes !== null && !MINUTE_STEPS.includes(parts.minutes)
    ? [...MINUTE_STEPS, parts.minutes].sort((a, b) => a - b)
    : MINUTE_STEPS;

  const border = invalid ? "border-red-400" : variant === "initiative" ? "border-[#C3C6D4]" : "border-gray-300";
  const selectClassName = `h-11 rounded-md border ${border} bg-white px-2 text-sm text-[#323338] outline-none transition focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/15`;
  const missingPeriod = parts.hour !== null && parts.period === null;

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <select
        id={id}
        aria-label={`${label}: hour`}
        aria-invalid={invalid}
        className={`${selectClassName} w-[4.25rem]`}
        value={parts.hour ?? ""}
        onChange={(event) => update({ hour: event.target.value ? Number(event.target.value) : null })}
      >
        <option value="" disabled>Hr</option>
        {HOURS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
      </select>
      <span aria-hidden className="-mx-1 text-sm font-semibold text-[#676879]">:</span>
      <select
        aria-label={`${label}: minutes`}
        aria-invalid={invalid}
        className={`${selectClassName} w-[4.25rem]`}
        value={parts.minutes ?? ""}
        onChange={(event) => update({ minutes: event.target.value === "" ? null : Number(event.target.value) })}
      >
        <option value="" disabled>Min</option>
        {minuteOptions.map((minutes) => <option key={minutes} value={minutes}>{pad(minutes)}</option>)}
      </select>
      <div className={`inline-flex h-11 overflow-hidden rounded-md border ${missingPeriod || invalid ? "border-red-400" : border}`}>
        {PERIODS.map((period) => {
          const selected = parts.period === period;
          return (
            <button
              key={period}
              type="button"
              aria-pressed={selected}
              aria-label={`${label}: ${period}`}
              onClick={() => update({ period })}
              className={`min-w-[3rem] px-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A73E8] ${selected ? "bg-[#1A73E8] text-white" : "bg-white text-[#323338] hover:bg-[#F0F4FF]"} ${period === "PM" ? `border-l ${missingPeriod || invalid ? "border-red-400" : border}` : ""}`}
            >
              {period}
            </button>
          );
        })}
      </div>
      {missingPeriod && <span className="w-full text-xs text-red-600">Choose AM or PM</span>}
    </div>
  );
};
