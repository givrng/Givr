import type { AxiosInstance } from "axios";
import type { OrganizationDashboardProps, VolunteerApplicationProps } from "../../interface/interfaces";

/**
 * What's waiting on an organization, for its dashboard tab counts (product rules, 3 Dec 2026):
 *  - Project Management: draft projects it can publish (only once the organization is verified,
 *    since publishing needs verification)
 *  - Applications: applicants not yet accepted or rejected. Participants on the same tab don't count
 * Each part is independent: if one request fails, only that tab loses its number (null = unknown).
 */
export type OrganizationAttention = Partial<Record<"Project Management" | "Applications", number | null>>;

const orNull = <T,>(promise: Promise<T>) => promise.catch(() => null);

async function pendingApplicants(api: AxiosInstance): Promise<number> {
  const { data } = await api.get<VolunteerApplicationProps[]>("/projects/applicants");
  if (!Array.isArray(data)) throw new Error("Unexpected applicants response");
  // Count undecided ones; an entry without a status is treated as undecided, as the list shows it for review
  return data.filter((applicant) => !applicant.projectApplied?.status || applicant.projectApplied.status === "APPLIED").length;
}

async function publishableDrafts(api: AxiosInstance): Promise<number> {
  const { data } = await api.get<OrganizationDashboardProps>("/dashboard");
  if (data?.status !== "VERIFIED") return 0;
  return data.projects?.draftProjects?.length ?? 0;
}

export async function loadOrganizationAttention(api: AxiosInstance): Promise<OrganizationAttention> {
  const [applications, drafts] = await Promise.all([orNull(pendingApplicants(api)), orNull(publishableDrafts(api))]);
  return { Applications: applications, "Project Management": drafts };
}
