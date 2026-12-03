import type { AxiosInstance } from "axios";
import type { IndividualApplicationProps, IndividualDonationProps, IndividualInitiativeProps, PagedResponse } from "../../interface/interfaces";

/**
 * What's waiting on an initiative creator, for the tab counts on /individual (product rules, 3 Dec 2026):
 *  - My initiatives: approved drafts that can be published, including unfinished or failed payments
 *    (drafts still in admin review don't count; payments being confirmed are removed by the page)
 *  - Applications: applications not yet accepted or rejected
 *  - Contributions: pledges to my initiatives not yet accepted or rejected
 *  - Participants: no count
 * Each part is independent: if one request fails, only that tab loses its number (null = unknown).
 */
export interface IndividualAttention {
  /** Approved drafts. The page subtracts any whose payment is currently being confirmed */
  publishableDraftIds: number[] | null;
  pendingApplications: number | null;
  pendingContributions: number | null;
}

const PAGE_SIZE = 100;
/** The applications endpoint can't filter by status, so we read pages until this cap (backend ask: a count or a filter) */
const MAX_APPLICATION_PAGES = 5;

const orNull = <T,>(promise: Promise<T>) => promise.catch(() => null);

async function publishableDraftIds(api: AxiosInstance): Promise<number[]> {
  const { data } = await api.get<PagedResponse<IndividualInitiativeProps>>("/initiative", { params: { status: "DRAFT", pageNum: 0, pageSize: PAGE_SIZE } });
  return (data?.content ?? []).filter((item) => item.status === "DRAFT" && item.reviewStatus === "Approved").map((item) => item.id);
}

async function pendingApplications(api: AxiosInstance): Promise<number> {
  let count = 0;
  for (let pageNum = 0; pageNum < MAX_APPLICATION_PAGES; pageNum++) {
    const { data } = await api.get<PagedResponse<IndividualApplicationProps>>("/initiative/applications", { params: { pageNum, pageSize: PAGE_SIZE } });
    const content = data?.content ?? [];
    count += content.filter((application) => application.projectApplied?.status === "APPLIED").length;
    const totalPages = data?.page?.totalPages ?? 1;
    if (content.length < PAGE_SIZE || pageNum + 1 >= totalPages) break;
  }
  return count;
}

async function pendingContributions(api: AxiosInstance): Promise<number> {
  // The status filter lets the server count them: one tiny request, exact total
  const { data } = await api.get<PagedResponse<IndividualDonationProps>>("/initiative/donations", { params: { status: "Pending_acceptance", pageNum: 0, pageSize: 1 } });
  const first = data?.content?.[0];
  const filterHonoured = !first || first.status === "Pending_acceptance";
  if (filterHonoured && typeof data?.page?.totalElements === "number") return data.page.totalElements;
  // Filter ignored or no total: count a page ourselves
  const all = await api.get<PagedResponse<IndividualDonationProps>>("/initiative/donations", { params: { pageNum: 0, pageSize: PAGE_SIZE } });
  return (all.data?.content ?? []).filter((donation) => donation.status === "Pending_acceptance").length;
}

export async function loadIndividualAttention(api: AxiosInstance): Promise<IndividualAttention> {
  const [drafts, applications, contributions] = await Promise.all([
    orNull(publishableDraftIds(api)),
    orNull(pendingApplications(api)),
    orNull(pendingContributions(api)),
  ]);
  return { publishableDraftIds: drafts, pendingApplications: applications, pendingContributions: contributions };
}
