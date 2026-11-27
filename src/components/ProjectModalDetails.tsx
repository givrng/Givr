import { Avatar } from "./Avatar";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { creatorIndividualName, isIndividualLed, projectOrganization, projectParticipantCount, type InitiativeResources, type ProjectProps } from "../interface/interfaces";
import { formatDisplayDate } from "../utils/date";
import useAuthFetch from "./hooks/useAuthFetch";
import { eligibilityMessage, getInitiativeEligibility, type InitiativeEligibility } from "../utils/initiativeEligibility";
import { VERIFY_IDENTITY_PATH } from "../utils/verification";
import { ListingTypeTag } from "./ListingTypeTag";

const DetailRow: React.FC<{ label: string; children: ReactNode }> = ({ label, children }) => (
  <div className="flex items-start gap-2 text-sm text-gray-600">
    <span className="w-36 shrink-0 font-semibold text-gray-700">{label}</span>
    <span className="min-w-0 flex-1 break-words text-gray-600">{children}</span>
  </div>
);

const SectionTitle: React.FC<{ children: ReactNode }> = ({ children }) => (
  <h3 className="mb-2 text-sm font-semibold text-gray-800">{children}</h3>
);

type ResourcesState = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "ready"; data: InitiativeResources };

/**
 * `checkEligibility` is for people browsing to apply; leave it off where the viewer manages the listing.
 */
const ProjectDetailsModal: React.FC<{ project: ProjectProps; checkEligibility?: boolean }> = ({ project, checkEligibility = false }) => {
  const isInitiative = isIndividualLed(project.type);
  const { API } = useAuthFetch("volunteer");
  const { API: individualAPI } = useAuthFetch("individual");

  // What the initiative needs, and its video, live on a separate endpoint from the listing itself
  const [resources, setResources] = useState<ResourcesState>({ status: "idle" });
  useEffect(() => {
    if (!isInitiative || typeof project.id !== "number") return;
    let cancelled = false;
    setResources({ status: "loading" });
    API().get(`/initiative/${project.id}/resources`)
      .then(({ data }) => {
        if (cancelled) return;
        setResources({ status: "ready", data: {
          items: Array.isArray(data?.items) ? data.items : [],
          services: Array.isArray(data?.services) ? data.services : [],
          media: data?.media?.mediaUrl ? data.media : undefined,
        } });
      })
      .catch(() => { if (!cancelled) setResources({ status: "error" }); });
    return () => { cancelled = true; };
  }, [API, isInitiative, project.id]);

  // Tell people up front if they can't apply, instead of after they've filled in the form
  const [eligibility, setEligibility] = useState<InitiativeEligibility | null>(null);
  useEffect(() => {
    if (!checkEligibility || !isInitiative || typeof project.id !== "number") return;
    let cancelled = false;
    getInitiativeEligibility({ volunteer: API(), individual: individualAPI() }, project.id)
      .then((result) => { if (!cancelled) setEligibility(result); });
    return () => { cancelled = true; };
  }, [API, individualAPI, checkEligibility, isInitiative, project.id]);
  const notice = eligibility ? eligibilityMessage(eligibility) : null;

  const organization = projectOrganization(project);
  const individualName = creatorIndividualName(project);
  const individualPhoto = project.creator?.individual?.profileUrl;
  const flierUrl = project.projectFlierUrl || project.projectCardUrl;
  const locationLabel = project.location?.lga || project.location?.state
    ? [project.location?.lga, project.location?.state].filter(Boolean).join(", ")
    : "";
  const attendance =
    project.attendanceHours?.from && project.attendanceHours?.to
      ? `${project.attendanceHours.from} - ${project.attendanceHours.to}`
      : "";

  return (
    <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
      {flierUrl && (
        <img
          src={flierUrl}
          alt={`${project.title} flier`}
          className="mb-5 h-48 w-full rounded-xl object-cover"
        />
      )}

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2"><ListingTypeTag type={project.type} /></div>
          <h2 className="text-lg font-bold leading-snug text-gray-900">{project.title || (isInitiative ? "Untitled initiative" : "Untitled project")}</h2>
          {organization?.name ? (
            <p className="mt-1 text-sm font-medium text-gray-500">{organization.name}</p>
          ) : isInitiative && (
            // Name and photo only: the API also sends the creator's email and phone, which must never be shown here
            <p className="mt-1 flex items-center gap-2 text-sm font-medium text-gray-500">
              <Avatar src={individualPhoto} alt="" className="h-6 w-6 rounded-full object-cover" fallback={null} />
              {individualName ? <>Led by {individualName} · verified individual</> : "Led by a verified individual"}
            </p>
          )}
        </div>
        {organization?.status && (
          <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
            {organization.status}
          </span>
        )}
      </div>

      {notice && (
        <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">{notice.title}</p>
          <p className="mt-1 leading-relaxed">{notice.body}</p>
          {notice.canVerify && (
            <Link to={VERIFY_IDENTITY_PATH} className="mt-3 inline-block font-semibold text-[#1A73E8] hover:underline">Verify my identity</Link>
          )}
        </div>
      )}

      {project.description && (
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-gray-600">{project.description}</p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border border-gray-100 bg-gray-50/60 p-4 sm:grid-cols-2">
        {locationLabel && <DetailRow label="Location">{locationLabel}</DetailRow>}
        {project.address && <DetailRow label="Address">{project.address}</DetailRow>}
        <DetailRow label="Start date">{formatDisplayDate(project.startDate)}</DetailRow>
        <DetailRow label="End date">{formatDisplayDate(project.endDate)}</DetailRow>
        <DetailRow label="Deadline">{formatDisplayDate(project.applicationDeadline)}</DetailRow>
        {attendance && <DetailRow label="Hours">{attendance}</DetailRow>}
        <DetailRow label="Volunteers needed">{project.maxVolunteers ?? "-"}</DetailRow>
        <DetailRow label="Participants">{projectParticipantCount(project)}</DetailRow>
        {typeof project.rating === "number" && (
          <DetailRow label="Rating">{project.rating.toFixed(1)} / 5</DetailRow>
        )}
      </div>

      {project.categories && project.categories.length > 0 && (
        <div className="mt-5">
          <SectionTitle>Categories</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {project.categories.map((cat, i) => (
              <span key={i} className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
                {cat}
              </span>
            ))}
          </div>
        </div>
      )}

      {project.requiredSkills && project.requiredSkills.length > 0 && (
        <div className="mt-5">
          <SectionTitle>Required skills</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {project.requiredSkills.map((skill, i) => (
              <span key={i} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {isInitiative && <InitiativeNeeds resources={resources} />}

      {project.specialRequirements && (
        <div className="mt-5">
          <SectionTitle>Special requirements</SectionTitle>
          <p className="text-sm leading-relaxed text-gray-600">{project.specialRequirements}</p>
        </div>
      )}

      {organization && (
        <div className="mt-6 border-t border-gray-100 pt-4">
          <SectionTitle>Organization</SectionTitle>
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {organization.website && <DetailRow label="Website">{organization.website}</DetailRow>}
            {typeof organization.numOfActiveProjects === "number" && (
              <DetailRow label="Active projects">{organization.numOfActiveProjects}</DetailRow>
            )}
            {organization.category && organization.category.length > 0 && (
              <DetailRow label="Type">{organization.category.join(", ")}</DetailRow>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/** Skills/services (people needed), physical items (quantities) and the creator's video */
const InitiativeNeeds: React.FC<{ resources: ResourcesState }> = ({ resources }) => {
  if (resources.status === "idle") return null;
  if (resources.status === "loading")
    return <p role="status" className="mt-5 text-sm text-gray-500">Loading what this initiative needs…</p>;
  if (resources.status === "error")
    return <p role="alert" className="mt-5 text-sm text-red-700">We couldn't load what this initiative needs. Please try again later.</p>;

  const { items, services, media } = resources.data;
  return (
    <>
      {media?.mediaUrl && (
        <div className="mt-5">
          <SectionTitle>Video from the organizer</SectionTitle>
          <video src={media.mediaUrl} controls preload="metadata" playsInline className="aspect-video w-full rounded-xl bg-black" aria-label="Video about this initiative" />
        </div>
      )}

      <div className="mt-5">
        <SectionTitle>Skills and services needed</SectionTitle>
        {services.length > 0 ? (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100">
            {services.map((service) => (
              <li key={service.resourceId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium capitalize text-gray-800">{service.resource}</span>
                <span className="shrink-0 text-gray-500">{service.quantity} {service.quantity === 1 ? "person" : "people"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-gray-500">No specific skills or services listed. General helpers are welcome.</p>}
      </div>

      <div className="mt-5">
        <SectionTitle>Items needed</SectionTitle>
        {items.length > 0 ? (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100">
            {items.map((item) => (
              <li key={item.resourceId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium capitalize text-gray-800">{item.resource}</span>
                <span className="shrink-0 text-gray-500">{item.quantity} needed</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-gray-500">This initiative isn't asking for items.</p>}
      </div>
    </>
  );
};

export default ProjectDetailsModal;