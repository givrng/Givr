import type { AxiosInstance } from "axios";
import type { IndividualApplicationProps, IndividualDonationProps, IndividualInitiativeProps, PagedResponse, ProjectStats } from "../../interface/interfaces";

/**
 * What's waiting on an initiative creator, for the tab counts on /individual (product rules, 3 Dec 2026):
 *  - My initiatives: approved drafts that can be published, including unfinished or failed payments
 *    (drafts still in admin review don't count; payments being confirmed are removed by the page)
 *  - Applications: applications not yet accepted or rejected
 *  - Contributions: pledges to my initiatives not yet accepted or rejected
 *  - Participants: no count
 *
 * All three come from GET /individual/initiative/stats in one request. publishableProjects counts
 * initiatives in DRAFT with reviewStatus Approved (backend confirmed it's limited to drafts, 4 Dec 2026);
 * the page then leaves out drafts whose payment is being confirmed, which only it knows about.
 * If stats fails, each count falls back to its own list request. null = unknown, badge hidden.
 */
export interface IndividualAttention {
  /** Approved drafts. The page subtracts any whose payment is currently being confirmed */
  publishableDrafts: number | null;
  pendingApplications: number | null;
  pendingContributions: number | null;
}

const orNull = <T,>(promise: Promise<T>) => promise.catch(() => null);
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Fallback: count approved drafts from the list */
async function countPublishableDrafts(api: AxiosInstance): Promise<number> {
  const { data } = await api.get<PagedResponse<IndividualInitiativeProps>>("/initiative", { params: { status: "DRAFT", pageNum: 0, pageSize: 100 } });
  if (!Array.isArray(data?.content)) throw new Error("Unexpected initiatives response");
  return data.content.filter((item) => item.status === "DRAFT" && item.reviewStatus === "Approved").length;
}

async function stats(api: AxiosInstance): Promise<ProjectStats> {
  const { data } = await api.get<ProjectStats>("/initiative/stats");
  if (!data || typeof data !== "object") throw new Error("Unexpected stats response");
  return data;
}

/** Fallback: the list's own total, filtered by status on the server */
async function countByStatus<T extends object>(api: AxiosInstance, path: string, status: string): Promise<number> {
  const { data } = await api.get<PagedResponse<T>>(path, { params: { status, pageNum: 0, pageSize: 1 } });
  if (!isCount(data?.page?.totalElements)) throw new Error("No total in response");
  return data.page.totalElements;
}

export async function loadIndividualAttention(api: AxiosInstance): Promise<IndividualAttention> {
  const counts = await orNull(stats(api));
  const [drafts, applications, contributions] = await Promise.all([
    isCount(counts?.publishableProjects) ? counts.publishableProjects : orNull(countPublishableDrafts(api)),
    isCount(counts?.pendingApplications) ? counts.pendingApplications : orNull(countByStatus<IndividualApplicationProps>(api, "/initiative/applications", "APPLIED")),
    isCount(counts?.pendingDonations) ? counts.pendingDonations : orNull(countByStatus<IndividualDonationProps>(api, "/initiative/donations", "Pending_acceptance")),
  ]);
  return { publishableDrafts: drafts, pendingApplications: applications, pendingContributions: contributions };
}
