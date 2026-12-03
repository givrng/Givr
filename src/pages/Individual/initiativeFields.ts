import type { IndividualInitiativeProps, location } from "../../interface/interfaces";
import { sanitizeItemNeeds } from "../../utils/items";
import { parseTime, toTime24 } from "../../utils/time";

/** Saved times can be "14:30", "14:30:00" or "2:30 PM"; the form works in 24-hour "HH:mm" */
const normaliseTime = (raw?: string) => {
  const time = parseTime(raw);
  return time ? toTime24(time) : "";
};

/** The initiative form's fields, shared by the form and the edit modal */
// A skill/service or physical item the initiative needs; `quantity` is people for services
export type ResourceNeed = { name: string; quantity: number };

export type InitiativeFields = {
  title: string;
  description: string;
  category: string;
  location: location;
  address: string;
  startDate: string;
  endDate: string;
  applicationDeadline: string;
  attendanceFrom: string;
  attendanceTo: string;
  maxVolunteers: number;
  requiredSkills: string[];
  specialRequirements: string;
  serviceNeeds: ResourceNeed[];
  itemNeeds: ResourceNeed[];
  videoUrl: string;
  flierUrl: string;
};

/** People asked for across all skills and services */
export const totalServiceSlots = (needs: ResourceNeed[]) =>
  sanitizeItemNeeds(needs).reduce((sum, need) => sum + need.quantity, 0);

/** Prefill the form from an existing initiative; the list endpoint has no video URL, so it's passed separately */
export const fieldsFromInitiative = (initiative: IndividualInitiativeProps, videoUrl: string): InitiativeFields => ({
  title: initiative.title ?? "",
  description: initiative.description ?? "",
  category: initiative.categories?.[0] ?? "",
  location: { state: initiative.location?.state ?? "", lga: initiative.location?.lga ?? "" },
  address: initiative.address ?? "",
  startDate: initiative.startDate ?? "",
  endDate: initiative.endDate ?? "",
  applicationDeadline: initiative.applicationDeadline ?? "",
  attendanceFrom: normaliseTime(initiative.attendanceHours?.from),
  attendanceTo: normaliseTime(initiative.attendanceHours?.to),
  maxVolunteers: initiative.maxVolunteers ?? 0,
  requiredSkills: initiative.requiredSkills ?? [],
  specialRequirements: initiative.specialRequirements ?? "",
  serviceNeeds: (initiative.services ?? []).map(({ resource, quantity }) => ({ name: resource, quantity })),
  itemNeeds: (initiative.items ?? []).map(({ resource, quantity }) => ({ name: resource, quantity })),
  videoUrl,
  flierUrl: initiative.projectFlierUrl ?? "",
});

