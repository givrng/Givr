import type { AxiosInstance } from "axios";
import type { ProjectStats, VolunteerApplicationProps } from "../../interface/interfaces";

/**
 * What's waiting on an organization, for its dashboard tab counts (product rules, 3 Dec 2026):
 *  - Project Management: draft projects it can publish (only once the organization is verified,
 *    since publishing needs verification; the page applies that rule from its dashboard data)
 *  - Applications: applicants not yet accepted or rejected. Participants on the same tab don't count
 *
 * Both come from GET /organization/projects/stats in one request (its donation fields are always 0
 * for organizations and aren't used). If stats fails, Applications falls back to counting the
 * pending applicants list. null = unknown, badge hidden.
 */
export interface OrganizationAttention {
  draftProjects: number | null;
  pendingApplications: number | null;
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

async function pendingApplicantsFromList(api: AxiosInstance): Promise<number> {
  const { data } = await api.get<VolunteerApplicationProps[]>("/projects/applicants", { params: { status: "APPLIED" } });
  if (!Array.isArray(data)) throw new Error("Unexpected applicants response");
  return data.filter((applicant) => !applicant.projectApplied?.status || applicant.projectApplied.status === "APPLIED").length;
}

export async function loadOrganizationAttention(api: AxiosInstance): Promise<OrganizationAttention> {
  const stats = await api.get<ProjectStats>("/projects/stats").then((response) => response.data).catch(() => null);
  const pendingApplications = isCount(stats?.pendingApplications)
    ? stats.pendingApplications
    : await pendingApplicantsFromList(api).catch(() => null);
  return { draftProjects: isCount(stats?.publishableProjects) ? stats.publishableProjects : null, pendingApplications };
}
