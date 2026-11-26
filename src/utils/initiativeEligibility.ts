import type { AxiosInstance } from "axios";
import { getVerificationState, type VerificationState } from "./verification";

/**
 * Whether the signed-in person may apply to an individual-led initiative, worked out before
 * they open the form (product rule: only verified individuals may apply, and not to their own initiative).
 * The backend has the final say; this only spares people a form they can't submit.
 */
export type InitiativeEligibility =
  | { kind: "eligible" }
  | { kind: "not_verified"; state: Exclude<VerificationState, "verified"> }
  | { kind: "owner" }
  | { kind: "unknown" };

const CACHE_MS = 60_000;
let cached: { at: number; promise: Promise<{ state: VerificationState; ownIds: Set<number> }> } | null = null;

/** Forget the cached answer, e.g. after verifying or creating an initiative */
export const resetInitiativeEligibility = () => { cached = null; };

type Clients = { volunteer: AxiosInstance; individual: AxiosInstance };

const loadViewer = async ({ volunteer, individual }: Clients) => {
  const profile = await volunteer.get("/profile");
  const state = getVerificationState(profile.data?.verificationStatus);
  const ownIds = new Set<number>();
  // Only verified people can create initiatives, so only they can own one. Initiatives carry no creator
  // field, so ownership is read from the person's own list.
  if (state === "verified") {
    try {
      const own = await individual.get("/initiative", { params: { status: "ALL", pageNum: 0, pageSize: 200 } });
      for (const item of own.data?.content ?? []) if (typeof item?.id === "number") ownIds.add(item.id);
    } catch {
      // Not knowing ownership must not block applying; the backend has to enforce this rule regardless
    }
  }
  return { state, ownIds };
};

/** `clients` are the clients from useAuthFetch("volunteer") and useAuthFetch("individual") */
export async function getInitiativeEligibility(clients: Clients, initiativeId: number): Promise<InitiativeEligibility> {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    cached = { at: Date.now(), promise: loadViewer(clients) };
    cached.promise.catch(() => { cached = null; });
  }
  try {
    const { state, ownIds } = await cached.promise;
    if (state !== "verified") return { kind: "not_verified", state };
    if (ownIds.has(initiativeId)) return { kind: "owner" };
    return { kind: "eligible" };
  } catch {
    return { kind: "unknown" };
  }
}

/** What to tell someone who can't apply yet, in plain words */
export function eligibilityMessage(result: InitiativeEligibility): { title: string; body: string; canVerify: boolean } | null {
  switch (result.kind) {
    case "not_verified":
      if (result.state === "in_review")
        return { title: "Your verification is still in review", body: "Only verified accounts can apply to initiatives created by individuals. We'll let you know as soon as your identity is confirmed, then you can apply.", canVerify: false };
      if (result.state === "failed")
        return { title: "Verify your identity to apply", body: "Your last verification didn't go through. Only verified accounts can apply to initiatives created by individuals, so please try verifying again.", canVerify: true };
      return { title: "Verify your identity to apply", body: "Only verified accounts can apply to initiatives created by individuals. It takes a few minutes: you'll need your NIN or driver's licence.", canVerify: true };
    case "owner":
      return { title: "This is your initiative", body: "You can't apply to an initiative you created. Manage it, and review applications, from My Initiatives.", canVerify: false };
    default:
      return null;
  }
}
