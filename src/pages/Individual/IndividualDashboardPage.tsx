import { Avatar } from "../../components/Avatar";
import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, BadgeCheck, BriefcaseBusiness, Clock3, CreditCard, Fingerprint, HandHeart, Inbox, Loader2, LockKeyhole, Pencil, Plus, ShieldCheck, Trash2, UserRound, UsersRound } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { draftReviewState, publishInitiative, readPublishedParam } from "./initiativePublishing";
import { PublishReturnNotice, type PublishNoticeState } from "./PublishReturnNotice";
import { useInitiativePayments } from "./initiativePayments";
import { loadIndividualAttention } from "./individualAttention";
import { useAttentionCounts } from "../../components/hooks/useAttentionCounts";
import { TabBadge } from "../../components/TabBadge";
import { fetchFreePublishCount, fetchPaymentFees, formatNaira } from "../../utils/paymentFees";
import { projectParticipantCount, resourceProgress } from "../../interface/interfaces";
import { DashboardHeader } from "../../components/dashboardHeader";
import useAuthFetch from "../../components/hooks/useAuthFetch";
import { useConfirmAsk } from "../../components/hooks/useConfirm";
import { getVerificationState, VERIFY_IDENTITY_PATH } from "../../utils/verification";
import { EDITABLE_STATUSES } from "./CreateInitiativeModal";
import { MyPledgesList } from "./MyPledgesList";
import { Modal } from "../../components/hooks/useModal";
import ProjectDetailsModal from "../../components/ProjectModalDetails";
import { applicationIdOf } from "../../interface/interfaces";
import type { IndividualApplicationProps, IndividualDonationProps, IndividualDonationStatus, IndividualInitiativeProps, IndividualParticipationProps, PagedResponse, ParticipationStatus, ProjectProps } from "../../interface/interfaces";

const tabs = ["Overview", "My initiatives", "Applications", "Participants", "Contributions"] as const;
type DashboardTab = typeof tabs[number];

type ApplicationStatusFilter = "APPLIED" | "APPROVED" | "REJECTED";
const APPLICATION_FILTERS: [ApplicationStatusFilter, string][] = [["APPLIED", "Pending"], ["APPROVED", "Accepted"], ["REJECTED", "Rejected"]];
const APPLICATION_STATUS_LABEL: Record<string, string> = { APPLIED: "Pending", APPROVED: "Accepted", REJECTED: "Rejected" };
const EMPTY_APPLICATIONS: Record<ApplicationStatusFilter, { title: string; body: string }> = {
  APPLIED: { title: "No applications waiting", body: "New volunteer applications for your initiatives will appear here for you to accept or reject." },
  APPROVED: { title: "No accepted applications", body: "Applications you accept will appear here." },
  REJECTED: { title: "No rejected applications", body: "Applications you reject will appear here." },
};
const PARTICIPANT_STATUSES = ["IN_PROGRESS", "COMPLETED", "REJECTED"] as const;
const mergeById = <T extends { id: number | string }>(items: T[]) => [...new Map(items.map((item) => [item.id, item])).values()];

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined;
    if (typeof data?.message === "string") return data.message;
    if (error.response?.status === 403) {
      return "Your account may need identity verification before this action is available.";
    }
  }
  return error instanceof Error ? error.message : fallback;
};

// /individual/* requires the INDIVIDUAL authority, which is granted once verification succeeds.
// Before that the backend answers 403 (or 404 for a missing individual record). That's an empty state, not an error.
const isMissingIndividualAccount = (error: unknown) =>
  axios.isAxiosError(error) && (error.response?.status === 403 || error.response?.status === 404);

// Statuses that can't have the INDIVIDUAL authority yet. For these we skip the /individual/* calls entirely,
// which avoids a burst of 403s and token refresh attempts. Any other status still loads and handles 403 as empty.
const NOT_YET_INDIVIDUAL = new Set<string | null>([null, "UNVERIFIED", "AUTOMATIC_VERIFICATION_FAILED"]);

// Once published, an initiative can no longer be edited or deleted (backend rule: deleting one left its
// pledges and applications pointing at nothing). Only drafts can be deleted.
const DELETABLE_STATUSES = new Set(["DRAFT"]);

export interface InitiativesOutletContext {
  verificationStatus: string | null;
  verificationLoaded: boolean;
  /** Also called after an edit is saved */
  onInitiativeCreated: () => void;
  /** The initiatives already loaded, so the edit form can open without another request */
  initiatives: IndividualInitiativeProps[];
}

/** Donor contact details are shown only for pledges the creator has accepted */
const CONTACT_VISIBLE = new Set<IndividualDonationStatus>(["Promised_Accepted", "Promise_Fulfilled"]);

const donorName = (donation: IndividualDonationProps) =>
  [donation.donor?.firstname, donation.donor?.lastname].map((part) => part?.trim()).filter(Boolean).join(" ");

const donationStatusLabel: Record<IndividualDonationStatus, string> = {
  Pending_acceptance: "Pending acceptance",
  Promised_Accepted: "Pledge accepted",
  Promise_Fulfilled: "Fulfilled",
  Promise_Rejected: "Rejected",
};

// Several people can apply to one initiative, so the initiative id alone isn't a unique key
const applicationKey = (application: IndividualApplicationProps) => {
  const id = applicationIdOf(application);
  return id != null ? `app-${id}` : `app-${application.projectApplied.id}-${application.projectApplied.volunteer ?? application.firstname}-${application.projectApplied.appliedAt}`;
};

const formatDate = (dateValue: string) => {
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString();
};

export const IndividualDashboardPage: React.FC = () => {
  const routeLocation = useLocation();
  // Back from Paystack after paying an Initiative Activation Fee: open My initiatives and confirm the outcome there
  const [returnedFromPaymentId] = useState<number | null>(() => readPublishedParam(routeLocation.search));
  // An initiative that just went live, for the success banner ("" title when it isn't known)
  const [justPublished, setJustPublished] = useState<{ title: string; paid: boolean } | null>(null);
  // Guards against a double click starting two publishes (and two checkouts)
  const publishingRef = useRef(false);
  const [contributionView, setContributionView] = useState<"received" | "given">("received");
  const [activeTab, setActiveTab] = useState<DashboardTab>(() => readPublishedParam(routeLocation.search) != null ? "My initiatives" : "Overview");
  // Contributions has two sides: pledges received for my initiatives, and pledges I've made to others
  const [initiatives, setInitiatives] = useState<IndividualInitiativeProps[]>([]);
  // The initiative open in the "View" details modal
  const [viewingInitiative, setViewingInitiative] = useState<IndividualInitiativeProps | null>(null);
  const [initiativeTotal, setInitiativeTotal] = useState(0);
  const [initiativePage, setInitiativePage] = useState(0);
  const [initiativeTotalPages, setInitiativeTotalPages] = useState(0);
  const [initiativesLoading, setInitiativesLoading] = useState(true);
  const [initiativesError, setInitiativesError] = useState("");
  const [donations, setDonations] = useState<IndividualDonationProps[]>([]);
  const [donationPage, setDonationPage] = useState(0);
  const [donationTotalPages, setDonationTotalPages] = useState(0);
  const [donationsLoading, setDonationsLoading] = useState(true);
  const [donationsError, setDonationsError] = useState("");
  const [applications, setApplications] = useState<IndividualApplicationProps[]>([]);
  const [applicationPage, setApplicationPage] = useState(0);
  const [applicationTotalPages, setApplicationTotalPages] = useState(0);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [applicationsError, setApplicationsError] = useState("");
  const [applicationStatus, setApplicationStatus] = useState<ApplicationStatusFilter>("APPLIED");
  const [participants, setParticipants] = useState<IndividualParticipationProps[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantsError, setParticipantsError] = useState("");
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState("");
  const [verificationLoaded, setVerificationLoaded] = useState(false);
  const [actionError, setActionError] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const navigate = useNavigate();
  const { confirmAsk, ConfirmDialog } = useConfirmAsk({ isOrg: false });

  const { API: createIndividualApi } = useAuthFetch("individual");
  const { API: createVolunteerApi } = useAuthFetch("volunteer");
  const individualApi = useMemo(() => createIndividualApi(), [createIndividualApi]);
  const volunteerApi = useMemo(() => createVolunteerApi(), [createVolunteerApi]);

  const loadInitiatives = useCallback(async (pageNum = 0) => {
    setInitiativesLoading(true);
    setInitiativesError("");
    try {
      const response = await individualApi.get<PagedResponse<IndividualInitiativeProps>>("/initiative", {
        params: { status: "ALL", pageNum, pageSize: 20 },
      });
      if (!Array.isArray(response.data?.content)) {
        throw new Error("The initiatives response was not in the expected format.");
      }
      setInitiatives(response.data.content);
      setInitiativeTotal(response.data.page?.totalElements ?? response.data.content.length);
      setInitiativePage(response.data.page?.number ?? pageNum);
      setInitiativeTotalPages(response.data.page?.totalPages ?? 0);
    } catch (error) {
      if (isMissingIndividualAccount(error)) { setInitiatives([]); setInitiativeTotal(0); setInitiativeTotalPages(0); return; }
      setInitiativesError(getErrorMessage(error, "Could not load your initiatives."));
    } finally {
      setInitiativesLoading(false);
    }
  }, [individualApi]);

  const loadDonations = useCallback(async (pageNum = 0) => {
    setDonationsLoading(true);
    setDonationsError("");
    try {
      const response = await individualApi.get<PagedResponse<IndividualDonationProps>>("/initiative/donations", {
        params: { pageNum, pageSize: 30 },
      });
      if (!Array.isArray(response.data?.content)) {
        throw new Error("The donations response was not in the expected format.");
      }
      setDonations(response.data.content);
      setDonationPage(response.data.page?.number ?? pageNum);
      setDonationTotalPages(response.data.page?.totalPages ?? 0);
    } catch (error) {
      if (isMissingIndividualAccount(error)) { setDonations([]); setDonationTotalPages(0); return; }
      setDonationsError(getErrorMessage(error, "Could not load donations to your initiatives."));
    } finally {
      setDonationsLoading(false);
    }
  }, [individualApi]);

  // The API lists one status at a time (APPLIED by default), so the tab filters by status
  const loadApplications = useCallback(async (pageNum = 0, status: ApplicationStatusFilter = applicationStatus) => {
    setApplicationsLoading(true);
    setApplicationsError("");
    try {
      const response = await individualApi.get<PagedResponse<IndividualApplicationProps>>("/initiative/applications", {
        params: { status, pageNum, pageSize: 30 },
      });
      if (!Array.isArray(response.data?.content)) {
        throw new Error("The applications response was not in the expected format.");
      }
      setApplications(response.data.content);
      setApplicationPage(response.data.page?.number ?? pageNum);
      setApplicationTotalPages(response.data.page?.totalPages ?? 0);
    } catch (error) {
      if (isMissingIndividualAccount(error)) { setApplications([]); setApplicationTotalPages(0); return; }
      setApplicationsError(getErrorMessage(error, "Could not load initiative applications."));
    } finally {
      setApplicationsLoading(false);
    }
  }, [individualApi, applicationStatus]);

  const loadParticipants = useCallback(async () => {
    setParticipantsLoading(true);
    setParticipantsError("");
    try {
      // The API returns one status per call (IN_PROGRESS by default); ask for each so completed
      // and rejected participants stay visible as before
      const lists = await Promise.all(PARTICIPANT_STATUSES.map(async (status) => {
        const response = await individualApi.get<IndividualParticipationProps[]>("/initiative/participants", { params: { status } });
        if (!Array.isArray(response.data)) {
          throw new Error("The participants response was not in the expected format.");
        }
        return response.data;
      }));
      setParticipants(mergeById(lists.flat()));
    } catch (error) {
      if (isMissingIndividualAccount(error)) { setParticipants([]); return; }
      setParticipantsError(getErrorMessage(error, "Could not load initiative participants."));
    } finally {
      setParticipantsLoading(false);
    }
  }, [individualApi]);

  useEffect(() => {
    void volunteerApi.get<{ verificationStatus?: string }>("/profile")
      .then((response) => setVerificationStatus(response.data.verificationStatus ?? null))
      .catch((error: unknown) => setVerificationError(getErrorMessage(error, "Could not check your verification status.")))
      .finally(() => setVerificationLoaded(true));
  }, [volunteerApi]);

  const identityState = getVerificationState(verificationStatus);
  // Until the status loads (or if it can't be loaded) don't claim the user is locked out
  const isLockedOut = verificationLoaded && !verificationError && identityState !== "verified";

  // If the profile check itself failed, still try the lists: the 403 handling keeps that safe
  const hasIndividualAccess = verificationLoaded && (Boolean(verificationError) || !NOT_YET_INDIVIDUAL.has(verificationStatus));

  // Publishing payments, tracked by the server, so every device shows the same state
  const initiativesRef = useRef(initiatives);
  useEffect(() => { initiativesRef.current = initiatives; });
  const { payments, markReturned, watch: watchPayment, isConfirming, returnedId } = useInitiativePayments(
    individualApi,
    hasIndividualAccess,
    initiatives,
    (initiativeId) => {
      // The server published it during the status check
      const title = initiativesRef.current.find((item) => item.id === initiativeId)?.title ?? "";
      setJustPublished({ title, paid: true });
      void loadInitiatives(initiativePage);
    },
  );

  // Tab counts: what's waiting on the creator. Re-read whenever a list reloads (i.e. after every action here),
  // on focus, and every minute
  const { data: attention, refresh: refreshAttention } = useAttentionCounts(() => loadIndividualAttention(individualApi), hasIndividualAccess);
  const listsChanged = useRef(false);
  useEffect(() => {
    // Skip the first render (the hook already loads on open); debounce so lists loading together cause one refresh
    if (!listsChanged.current) { listsChanged.current = true; return; }
    if (!hasIndividualAccess) return;
    const timer = setTimeout(() => void refreshAttention(), 400);
    return () => clearTimeout(timer);
  }, [initiatives, donations, applications, hasIndividualAccess, refreshAttention]);
  // A draft whose payment is being confirmed isn't waiting on the creator, so it comes off the server's count.
  // Payments are tracked for the approved drafts the page has loaded, plus the one just returned from Paystack.
  const confirmingDrafts = new Set([
    ...initiatives.filter((item) => item.status === "DRAFT" && item.reviewStatus === "Approved").map((item) => item.id),
    ...(returnedId != null ? [returnedId] : []),
  ].filter((id) => isConfirming(id))).size;
  const tabCounts: Partial<Record<DashboardTab, number | null>> = {
    "My initiatives": attention?.publishableDrafts != null ? Math.max(0, attention.publishableDrafts - confirmingDrafts) : null,
    Applications: attention?.pendingApplications ?? null,
    Contributions: attention?.pendingContributions ?? null,
  };

  // Paystack sends people back to /individual?published=<id>&reference=...: start confirming, then clean the URL
  // so a refresh or a shared link doesn't restart anything
  useEffect(() => {
    if (returnedFromPaymentId == null) return;
    markReturned(returnedFromPaymentId);
    navigate("/individual", { replace: true });
    // Runs once, for the URL the page was opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!verificationLoaded) return;
    if (!hasIndividualAccess) {
      setInitiativesLoading(false);
      setDonationsLoading(false);
      return;
    }
    void loadInitiatives();
    void loadDonations();
  }, [hasIndividualAccess, loadDonations, loadInitiatives, verificationLoaded]);

  useEffect(() => {
    if (!hasIndividualAccess) return;
    if (activeTab === "Applications") void loadApplications();
    if (activeTab === "Participants") void loadParticipants();
  }, [activeTab, hasIndividualAccess, loadApplications, loadParticipants]);

  /** Runs PATCH /publish and acts on the answer. confirmPayment asks before leaving for Paystack (null = don't ask) */
  const runPublish = async (initiative: IndividualInitiativeProps, confirmPayment: (() => Promise<boolean>) | null) => {
    const result = await publishInitiative(individualApi, initiative.id);
    if (result.kind === "payment_required") {
      if (confirmPayment && !(await confirmPayment())) return;
      window.location.assign(result.checkoutUrl);
      return;
    }
    if (result.kind === "processing") {
      // A payment is already being confirmed (maybe started on another device): never start a second one
      watchPayment(initiative.id);
      setActionError(result.message ?? "A payment for this initiative is already being confirmed. It goes live automatically once it's confirmed.");
      return;
    }
    if (result.kind === "payment_link_missing") {
      setActionError("Publishing this initiative needs the Initiative Activation Fee, but we couldn't open the payment page. Please try again later or contact support.");
      return;
    }
    setJustPublished({ title: initiative.title ?? "", paid: false });
    await loadInitiatives(initiativePage);
  };

  /** Runs an action for one initiative, once at a time (a double click can't start two checkouts) */
  const withPublishLock = async (initiative: IndividualInitiativeProps, action: () => Promise<void>, fallbackError: string) => {
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPendingAction(`initiative-${initiative.id}`);
    setActionError("");
    try {
      await action();
    } catch (error) {
      setActionError(getErrorMessage(error, fallbackError));
    } finally {
      publishingRef.current = false;
      setPendingAction("");
    }
  };

  // Only approved drafts with no payment in progress can be published. Free while the creator has a free publish
  // left; otherwise Paystack, after which the server publishes it. We never start a second payment
  const handlePublish = (initiative: IndividualInitiativeProps) => withPublishLock(initiative, async () => {
    if (initiative.status !== "DRAFT" || draftReviewState(initiative) !== "approved") return;
    // Tell the creator up front whether this publish is free or what it costs. Both lookups are optional:
    // if either fails, the wording falls back to the general rule and the backend still decides
    const [fees, freeLeft] = await Promise.all([fetchPaymentFees(), fetchFreePublishCount(individualApi)]);
    const fee = formatNaira(fees?.initiativeCreationFee);
    const feeText = fee ? `the ${fee} Initiative Activation Fee` : "the Initiative Activation Fee";
    const mustPay = freeLeft === 0;
    const confirmed = await confirmAsk({
      question: freeLeft === null
        ? `Publish "${initiative.title}"? It will be visible to volunteers straight away. Your first published initiative is free. If you've already used it, you'll pay ${feeText} on Paystack first.`
        : mustPay
          ? `Publish "${initiative.title}"? You've used your free publish, so you'll pay ${feeText} securely on Paystack. It goes live automatically once the payment is confirmed.`
          : `Publish "${initiative.title}"? This one is free (${freeLeft} free ${freeLeft === 1 ? "publish" : "publishes"} left). It will be visible to volunteers straight away.`,
      trueAnswer: mustPay ? "Continue to Paystack" : "Publish",
      falseAnswer: "Cancel",
    });
    if (!confirmed) return;
    // Already agreed to pay in the first question; otherwise the free count was unknown or out of date
    await runPublish(initiative, mustPay ? null : () => confirmAsk({
      question: `You've used your free publish, so publishing this initiative needs ${feeText}. You'll pay securely on Paystack, and it goes live automatically once the payment is confirmed. Continue to payment?`,
      trueAnswer: "Continue to Paystack",
      falseAnswer: "Not now",
    }));
  }, "Could not publish the initiative.");

  // An unfinished checkout (PENDING): the server hands back the same checkout, so there's no new charge
  const continuePayment = (initiative: IndividualInitiativeProps) =>
    withPublishLock(initiative, () => runPublish(initiative, null), "Could not open the payment page.");

  // A failed payment: publish creates a new checkout
  const retryPayment = (initiative: IndividualInitiativeProps) => withPublishLock(initiative, async () => {
    const confirmed = await confirmAsk({
      question: `Your last payment for "${initiative.title}" didn't go through. Try paying again on Paystack?`,
      trueAnswer: "Try again",
      falseAnswer: "Cancel",
    });
    if (confirmed) await runPublish(initiative, null);
  }, "Could not start a new payment.");

  /** Where an approved draft's publishing payment stands, for its row */
  const paymentStage = (initiative: IndividualInitiativeProps): "none" | "confirming" | "unfinished" | "failed" => {
    if (isConfirming(initiative.id)) return "confirming";
    const payment = payments[initiative.id];
    if (!payment || payment === "none") return "none";
    if (payment.status === "PENDING") return "unfinished";
    if (payment.status === "FAILED") return "failed";
    return "none";
  };

  // The banner above the tabs: a just-published initiative wins, then a payment being confirmed, then a failure
  const publishNotice: PublishNoticeState | null = (() => {
    if (justPublished) return { kind: "published", title: justPublished.title || undefined, paid: justPublished.paid };
    const titleOf = (id: number) => initiatives.find((item) => item.id === id)?.title;
    const confirming = initiatives.find((item) => item.status === "DRAFT" && isConfirming(item.id));
    if (confirming) return { kind: "confirming", title: confirming.title };
    if (returnedId != null && isConfirming(returnedId)) return { kind: "confirming", title: titleOf(returnedId) };
    const returnedPayment = returnedId != null ? payments[returnedId] : undefined;
    if (returnedId != null && returnedPayment && returnedPayment !== "none" && returnedPayment.status === "FAILED") return { kind: "failed", title: titleOf(returnedId) };
    return null;
  })();

  const updateInitiativeStatus = async (initiative: IndividualInitiativeProps, action: "completed") => {
    setPendingAction(`initiative-${initiative.id}`);
    setActionError("");
    try {
      await individualApi.patch(`/initiative/${initiative.id}/${action}`);
      await loadInitiatives(initiativePage);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not update the initiative."));
    } finally {
      setPendingAction("");
    }
  };

  // Only drafts can be deleted, and the deletion is permanent
  const deleteInitiative = async (initiative: IndividualInitiativeProps) => {
    if (!DELETABLE_STATUSES.has(initiative.status)) return;
    const confirmed = await confirmAsk({
      question: `Delete the draft "${initiative.title}"? This can't be undone.`,
      trueAnswer: "Delete",
      falseAnswer: "Cancel",
    });
    if (!confirmed) return;

    setPendingAction(`initiative-${initiative.id}`);
    setActionError("");
    try {
      await individualApi.delete(`/initiative/${initiative.id}`);
      // Step back a page if this was the last item on it
      const nextPage = initiatives.length === 1 && initiativePage > 0 ? initiativePage - 1 : initiativePage;
      await loadInitiatives(nextPage);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not delete the initiative."));
    } finally {
      setPendingAction("");
    }
  };

  const updateDonationStatus = async (donation: IndividualDonationProps, status: IndividualDonationStatus) => {
    setPendingAction(`donation-${donation.id}`);
    setActionError("");
    try {
      await individualApi.patch(`/initiative/donations/${encodeURIComponent(donation.id)}`, {
        donationId: donation.id,
        status,
      });
      await loadDonations(donationPage);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not update the donation status."));
    } finally {
      setPendingAction("");
    }
  };

  const updateApplicationStatus = async (application: IndividualApplicationProps, status: "APPROVED" | "REJECTED") => {
    if (application.projectApplied.status !== "APPLIED") return;
    const confirmed = await confirmAsk({
      question: `Are you sure you want to ${status === "APPROVED" ? "accept" : "reject"} this application?`,
      trueAnswer: status === "APPROVED" ? "Accept" : "Reject",
      falseAnswer: "Cancel",
    });
    if (!confirmed) return;

    // accept/reject take the applicationId. projectApplied.id is the initiative, so never fall back to it
    const id = applicationIdOf(application);
    if (id == null) {
      setActionError("This application can't be reviewed right now. Please refresh and try again later.");
      return;
    }
    setPendingAction(`application-${id}`);
    setActionError("");
    try {
      const endpoint = status === "APPROVED"
        ? `/initiative/applications/${id}/accept`
        : `/initiative/applications/${id}/reject`;
      await individualApi.patch(endpoint, null);
      await loadApplications(applicationPage);
    } catch (error) {
      // The API refuses applications that aren't on the caller's initiatives (or were already decided
      // elsewhere) with "initiative does not exist". Say what happened and show the current list.
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      setActionError(status && status >= 400 && status < 500
        ? "This application couldn't be updated. It may already have been decided, or it isn't on one of your initiatives. The list has been refreshed."
        : getErrorMessage(error, "Could not update the application."));
      if (status && status >= 400 && status < 500) void loadApplications(applicationPage);
    } finally {
      setPendingAction("");
    }
  };

  const updateParticipantStatus = async (participant: IndividualParticipationProps, status: ParticipationStatus) => {
    if (status === "COMPLETED" && participant.reviewable !== true) {
      setActionError("The participant response does not include completion eligibility, so this action is unavailable.");
      return;
    }
    if (participant.status !== "IN_PROGRESS") return;

    const confirmed = await confirmAsk({
      question: `Are you sure you want to ${status === "COMPLETED" ? "mark this participation completed" : "reject this participant"}?`,
      trueAnswer: status === "COMPLETED" ? "Complete" : "Reject",
      falseAnswer: "Cancel",
    });
    if (!confirmed) return;

    setPendingAction(`participant-${participant.id}`);
    setActionError("");
    try {
      await individualApi.patch("/initiative/participant", { id: participant.id, status });
      await loadParticipants();
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not update the participant status."));
    } finally {
      setPendingAction("");
    }
  };

  const participantGroups = useMemo(() => {
    const groups = new Map<number, { title: string; participants: IndividualParticipationProps[] }>();
    participants.forEach((participant) => {
      const group = groups.get(participant.project.id) ?? { title: participant.project.title, participants: [] };
      group.participants.push(participant);
      groups.set(participant.project.id, group);
    });
    return [...groups.entries()];
  }, [participants]);

  const totalSupporters = initiatives.reduce((total, initiative) => total + projectParticipantCount(initiative), 0);
  const totalItemsDonated = donations.reduce((total, donation) => total + donation.quantityDonated, 0);

  return (
    <main className="min-h-screen bg-[#F3FAFA] text-[#323338]">
      <DashboardHeader roleLabel="Individual" />
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-24 sm:px-6 lg:px-8">
        <button type="button" onClick={() => navigate("/volunteer")} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-[#676879] hover:text-[#1A73E8]">
          <ArrowLeft size={16} /> Back to dashboard
        </button>

        <header className="flex flex-col gap-5 border-b border-[#DDE3E8] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#1A73E8]">INDIVIDUAL SPACE</p>
            <h1 className="mt-2 text-3xl font-bold">Your initiatives</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#676879]">Turn a concern into a community effort. Find people ready to contribute their time, skills or items.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {isLockedOut ? (
              <>
                {(identityState === "unverified" || identityState === "failed") && (
                  <button type="button" onClick={() => navigate(VERIFY_IDENTITY_PATH)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#1A73E8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#155FC0]">
                    <ShieldCheck size={17} /> {identityState === "failed" ? "Retry verification" : "Verify & unlock access"}
                  </button>
                )}
                {/* Still clickable: the modal explains what's needed instead of failing silently */}
                <button type="button" onClick={() => navigate("/individual/create-initiative")} aria-haspopup="dialog" aria-describedby="verification-gate-title" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-[#C3C6D4] bg-white px-4 py-2.5 text-sm font-semibold text-[#676879] transition hover:bg-[#F8FAFC]">
                  <LockKeyhole size={16} /> Create initiative
                </button>
              </>
            ) : (
              <button type="button" onClick={() => navigate("/individual/create-initiative")} aria-haspopup="dialog" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#1A73E8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#155FC0]">
                <Plus size={17} /> Create initiative
              </button>
            )}
          </div>
        </header>

        {isLockedOut && identityState === "in_review" && (
          <section className="mt-6 flex items-start gap-4 rounded-xl border border-blue-200 bg-blue-50 p-5" aria-labelledby="verification-gate-title">
            <span className="rounded-lg bg-white p-2 text-[#1A73E8]"><Clock3 size={22} /></span>
            <div>
              <h2 id="verification-gate-title" className="font-semibold text-blue-950">Your verification is in review</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-blue-900">We've received your payment and are checking your details. You'll be able to create initiatives as soon as it's approved. There's nothing else you need to do.</p>
            </div>
          </section>
        )}

        {isLockedOut && (identityState === "unverified" || identityState === "failed") && (
          <section
            className={`mt-6 overflow-hidden rounded-xl border bg-white shadow-sm ${identityState === "failed" ? "border-red-200" : "border-[#BFD7FB]"}`}
            aria-labelledby="verification-gate-title"
          >
            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-7">
              <div className="flex items-start gap-4">
                <span className={`rounded-xl p-3 ${identityState === "failed" ? "bg-red-50 text-red-600" : "bg-[#EAF2FE] text-[#1A73E8]"}`}>
                  {identityState === "failed" ? <AlertTriangle size={26} /> : <ShieldCheck size={26} />}
                </span>
                <div>
                  <h2 id="verification-gate-title" className="text-lg font-semibold">
                    {identityState === "failed" ? "We couldn't verify your identity" : "Verify your account to unlock individual initiatives"}
                  </h2>
                  {identityState === "failed" ? (
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-[#676879]">
                      Your name or ID number didn't match official records. Check that they're exactly as they appear on your ID, then try again.
                    </p>
                  ) : (
                    <div className="mt-1 max-w-2xl space-y-2 text-sm leading-6 text-[#676879]">
                      <p>Complete your verification to create your own initiatives and participate in initiatives created by other individuals.</p>
                      <p>You can still apply for and volunteer on organization projects without completing this process. We verify individuals to help build trust and accountability within the individual initiatives community.</p>
                    </div>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => navigate(VERIFY_IDENTITY_PATH)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[#1A73E8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#155FC0]">
                {identityState === "failed" ? "Try again" : "Verify & unlock access"} <ArrowRight size={16} />
              </button>
            </div>
            {identityState === "unverified" && (
              <ol className="grid gap-px border-t border-[#E7EAEE] bg-[#E7EAEE] sm:grid-cols-3" aria-label="How verification works">
                {[
                  // Only NIN and driver's licence are accepted (VolunteerVerificationDto.idType)
                  { icon: Fingerprint, title: "Submit your ID and a photo", detail: "NIN or driver's licence" },
                  { icon: CreditCard, title: "Pay the Individual Access & Verification Fee", detail: "One-time payment, securely processed through Paystack." },
                  { icon: BadgeCheck, title: "We review and verify your details", detail: "Once approved, you can create and participate in individual-led initiatives." },
                ].map(({ icon: Icon, title, detail }, index) => (
                  <li key={title} className="flex items-start gap-3 bg-[#F8FAFC] px-6 py-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#1A73E8] ring-1 ring-[#BFD7FB]">{index + 1}</span>
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-medium"><Icon size={15} className="text-[#1A73E8]" /> {title}</p>
                      <p className="mt-0.5 text-xs text-[#676879]">{detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {identityState === "unverified" && (
              <p className="border-t border-[#E7EAEE] bg-[#F8FAFC] px-6 py-3 text-xs leading-5 text-[#676879]">
                The Individual Access & Verification Fee is a one-time account payment. It doesn't cover the Initiative Activation Fee, which applies when you publish initiatives after your first free one.
              </p>
            )}
          </section>
        )}
        {verificationError && <p role="alert" className="mt-4 text-sm text-red-700">{verificationError}</p>}
        {actionError && <p role="alert" className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}
        {publishNotice && (
          <div className="mt-4">
            <PublishReturnNotice notice={publishNotice} onDismiss={publishNotice.kind === "published" ? () => setJustPublished(null) : undefined} />
          </div>
        )}

        {/* Wraps on phones instead of scrolling sideways, so every tab and its count stays visible */}
        <nav className="mt-7 flex flex-wrap gap-x-1 border-b border-[#DDE3E8] sm:flex-nowrap sm:overflow-x-auto" aria-label="Individual dashboard sections">
          {tabs.map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-current={activeTab === tab ? "page" : undefined} className={`inline-flex shrink-0 items-center border-b-2 px-3 py-3 text-sm font-medium sm:px-4 transition ${activeTab === tab ? "border-[#1A73E8] text-[#1A73E8]" : "border-transparent text-[#676879] hover:text-[#323338]"}`}>
              {tab}<TabBadge count={tabCounts[tab]} />
            </button>
          ))}
        </nav>

        {activeTab === "Overview" && (
          <>
            <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Initiative activity">
              <article className="border border-[#DDE3E8] bg-white p-5">
                <div className="flex items-center justify-between text-sm text-[#676879]"><span>Initiatives</span><BriefcaseBusiness size={18} className="text-[#1A73E8]" /></div>
                <p className="mt-3 text-3xl font-bold">{initiativesLoading ? "…" : initiativeTotal}</p>
                <p className="mt-1 text-xs text-[#8A8D98]">Created by you</p>
              </article>
              <article className="border border-[#DDE3E8] bg-white p-5">
                <div className="flex items-center justify-between text-sm text-[#676879]"><span>People supporting</span><UsersRound size={18} className="text-[#34A853]" /></div>
                <p className="mt-3 text-3xl font-bold">{initiativesLoading ? "…" : totalSupporters}</p>
                <p className="mt-1 text-xs text-[#8A8D98]">Applicants on this page</p>
              </article>
              <article className="border border-[#DDE3E8] bg-white p-5">
                <div className="flex items-center justify-between text-sm text-[#676879]"><span>Items pledged</span><HandHeart size={18} className="text-[#B86705]" /></div>
                <p className="mt-3 text-3xl font-bold">{donationsLoading ? "…" : totalItemsDonated}</p>
                <p className="mt-1 text-xs text-[#8A8D98]">Across this donations page</p>
              </article>
            </section>
            {(initiativesError || donationsError) && (
              <div role="alert" className="mt-5 space-y-1 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
                {initiativesError && <p>{initiativesError}</p>}
                {donationsError && <p>{donationsError}</p>}
              </div>
            )}
            <section className="mt-8 border border-[#DDE3E8] bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Lead an initiative and coordinate support</h2>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-[#676879]">Supporters pledge time, skills or items. Money donations aren't collected on Givr.</p>
                </div>
                <BadgeCheck className="hidden shrink-0 text-[#34A853] sm:block" size={34} />
              </div>
            </section>
          </>
        )}

        {activeTab === "My initiatives" && (
          <section className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Initiatives you lead</h2>
              <button type="button" onClick={() => void loadInitiatives(initiativePage)} disabled={initiativesLoading} className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
                Refresh
              </button>
            </div>
            {initiativesError && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{initiativesError}</p>}
            {initiativesLoading ? (
              <p role="status" className="border border-[#DDE3E8] bg-white px-6 py-10 text-center text-sm text-[#676879]">Loading your initiatives…</p>
            ) : initiatives.length === 0 && !initiativesError ? (
              <div className="border border-dashed border-[#C3C6D4] bg-white px-6 py-12 text-center">
                <BriefcaseBusiness className="mx-auto text-[#1A73E8]" size={30} />
                <h3 className="mt-4 text-lg font-semibold">No initiatives yet</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#676879]">
                  {isLockedOut
                    ? "Once your identity is verified, initiatives you create will appear here."
                    : "Create an initiative to recruit volunteers and coordinate item or service pledges."}
                </p>
                {isLockedOut ? (
                  identityState !== "in_review" && (
                    <button type="button" onClick={() => navigate(VERIFY_IDENTITY_PATH)} className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#1A73E8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155FC0]"><ShieldCheck size={16} /> Verify & unlock access</button>
                  )
                ) : (
                  <button type="button" onClick={() => navigate("/individual/create-initiative")} className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#1A73E8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#155FC0]"><Plus size={16} /> Create initiative</button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {initiatives.map((initiative) => (
                  <article key={initiative.id} className="border border-[#DDE3E8] bg-white p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{initiative.title}</h3>
                          <span className="rounded-full bg-[#F3FAFA] px-2.5 py-1 text-xs font-medium text-[#676879]">{initiative.status}</span>
                          {initiative.status === "DRAFT" && <ReviewBadge initiative={initiative} />}
                        </div>
                        {initiative.status === "DRAFT" && <ReviewHint initiative={initiative} payment={paymentStage(initiative)} />}
                        <p className="mt-1 text-sm text-[#676879]">
                          {initiative.startDate || "Start date not set"} – {initiative.endDate || "End date not set"}
                          {" · "}{projectParticipantCount(initiative)} participants
                        </p>
                        {((initiative.services?.length ?? 0) > 0 || (initiative.items?.length ?? 0) > 0) && (
                          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="What this initiative needs: received so far out of needed">
                            {initiative.services?.map((service) => (
                              <li key={`s-${service.resourceId ?? service.resource}`} className="rounded-full bg-[#EAF2FE] px-2.5 py-1 text-xs font-medium text-[#1A73E8]">
                                {service.resource} · {resourceProgress(service).received}/{resourceProgress(service).needed}
                              </li>
                            ))}
                            {initiative.items?.map((item) => (
                              <li key={`i-${item.resourceId ?? item.resource}`} className="rounded-full bg-[#E8F5EC] px-2.5 py-1 text-xs font-medium text-[#287D3C]">
                                {item.resource} · {resourceProgress(item).received}/{resourceProgress(item).needed}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setViewingInitiative(initiative)} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC]">
                          View
                        </button>
                        {/* No editing or deleting a draft while its Initiative Activation Fee is being confirmed */}
                        {EDITABLE_STATUSES.has(initiative.status) && paymentStage(initiative) !== "confirming" && (
                          <button type="button" onClick={() => navigate(`/individual/initiatives/${initiative.id}/edit`)} className="inline-flex items-center gap-1.5 rounded-md border border-[#1A73E8] px-3 py-2 text-sm font-semibold text-[#1A73E8] hover:bg-[#EAF2FE]">
                            <Pencil size={15} aria-hidden /> Edit
                          </button>
                        )}
                        {initiative.status === "DRAFT" && draftReviewState(initiative) === "approved" && (
                          paymentStage(initiative) === "confirming" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EAF2FE] px-3 py-2 text-sm font-semibold text-[#1A73E8]">
                              <Loader2 size={15} className="animate-spin" aria-hidden /> Payment processing
                            </span>
                          ) : paymentStage(initiative) === "unfinished" ? (
                            <button type="button" onClick={() => void continuePayment(initiative)} disabled={pendingAction === `initiative-${initiative.id}`} className="inline-flex items-center gap-1.5 rounded-md bg-[#1A73E8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#155FC0] disabled:opacity-50">
                              {pendingAction === `initiative-${initiative.id}` && <Loader2 size={15} className="animate-spin" aria-hidden />} Continue payment
                            </button>
                          ) : paymentStage(initiative) === "failed" ? (
                            <button type="button" onClick={() => void retryPayment(initiative)} disabled={pendingAction === `initiative-${initiative.id}`} className="inline-flex items-center gap-1.5 rounded-md bg-[#1A73E8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#155FC0] disabled:opacity-50">
                              {pendingAction === `initiative-${initiative.id}` && <Loader2 size={15} className="animate-spin" aria-hidden />} Try again
                            </button>
                          ) : (
                            <button type="button" onClick={() => void handlePublish(initiative)} disabled={pendingAction === `initiative-${initiative.id}`} className="inline-flex items-center gap-1.5 rounded-md bg-[#1A73E8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#155FC0] disabled:opacity-50">
                              {pendingAction === `initiative-${initiative.id}` && <Loader2 size={15} className="animate-spin" aria-hidden />} Publish
                            </button>
                          )
                        )}
                        {(initiative.status === "OPEN" || initiative.status === "ONGOING") && (
                          <button type="button" onClick={() => void updateInitiativeStatus(initiative, "completed")} disabled={pendingAction === `initiative-${initiative.id}`} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50">
                            Mark completed
                          </button>
                        )}
                        {DELETABLE_STATUSES.has(initiative.status) && paymentStage(initiative) !== "confirming" && (
                          <button type="button" onClick={() => void deleteInitiative(initiative)} disabled={pendingAction === `initiative-${initiative.id}`} aria-label={`Delete ${initiative.title}`} className="inline-flex items-center gap-1.5 rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                            <Trash2 size={15} /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
                {initiativeTotalPages > 1 && (
                  <div className="flex items-center justify-between border border-[#DDE3E8] bg-white px-4 py-3 text-sm">
                    <button type="button" onClick={() => void loadInitiatives(initiativePage - 1)} disabled={initiativesLoading || initiativePage === 0} className="font-semibold text-[#1A73E8] disabled:opacity-50">Previous</button>
                    <span>Page {initiativePage + 1} of {initiativeTotalPages}</span>
                    <button type="button" onClick={() => void loadInitiatives(initiativePage + 1)} disabled={initiativesLoading || initiativePage + 1 >= initiativeTotalPages} className="font-semibold text-[#1A73E8] disabled:opacity-50">Next</button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === "Applications" && (
          <section className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Volunteer applications</h2>
                <p className="mt-1 text-sm text-[#676879]">Review people applying to your initiatives.</p>
              </div>
              <button type="button" onClick={() => void loadApplications(applicationPage)} disabled={applicationsLoading} className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
                Refresh
              </button>
            </div>
            <div role="tablist" aria-label="Application status" className="mb-4 inline-flex rounded-lg bg-[#EEF1F5] p-1">
              {APPLICATION_FILTERS.map(([status, label]) => (
                <button key={status} type="button" role="tab" aria-selected={applicationStatus === status}
                  onClick={() => setApplicationStatus(status)}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold transition sm:px-4 ${applicationStatus === status ? "bg-white text-[#1A73E8] shadow-sm" : "text-[#676879] hover:text-[#323338]"}`}>
                  {label}{status === "APPLIED" && <TabBadge count={tabCounts.Applications} />}
                </button>
              ))}
            </div>
            {applicationsError && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{applicationsError}</p>}
            {applicationsLoading ? (
              <p role="status" className="border border-[#DDE3E8] bg-white px-6 py-10 text-center text-sm text-[#676879]">Loading applications…</p>
            ) : applications.length === 0 && !applicationsError ? (
              <div className="border border-dashed border-[#C3C6D4] bg-white px-6 py-12 text-center">
                <Inbox className="mx-auto text-[#1A73E8]" size={30} />
                <h3 className="mt-4 text-lg font-semibold">{EMPTY_APPLICATIONS[applicationStatus].title}</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#676879]">{EMPTY_APPLICATIONS[applicationStatus].body}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {applications.map((application) => (
                  <article key={applicationKey(application)} className="border border-[#DDE3E8] bg-white p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <Avatar src={application.profileUrl} alt="" className="h-11 w-11 rounded-full border border-[#DDE3E8] object-cover" fallback={<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EAF2FE] text-[#1A73E8]"><UserRound size={20} /></span>} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{application.firstname} {application.lastname}</h3>
                            <span className="rounded-full bg-[#F3FAFA] px-2.5 py-1 text-xs font-medium text-[#676879]">{APPLICATION_STATUS_LABEL[application.projectApplied.status] ?? application.projectApplied.status}</span>
                          </div>
                          <p className="mt-1 text-sm text-[#676879]">For {application.projectApplied.title} · Applied {formatDate(application.projectApplied.appliedAt)}</p>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#323338]">{application.reason}</p>
                          {application.aboutVolunteer && <p className="mt-2 text-sm leading-6 text-[#676879]">{application.aboutVolunteer}</p>}
                          {application.additionalInfo && <p className="mt-2 text-sm leading-6 text-[#676879]">{application.additionalInfo}</p>}
                          <div className="mt-3 flex flex-wrap gap-2">
                            {application.skills.map((skill) => <span key={skill} className="rounded-full bg-[#F3FAFA] px-2.5 py-1 text-xs text-[#676879]">{skill}</span>)}
                            {application.specialSkills?.map((skill) => <span key={`special-${skill}`} className="rounded-full bg-[#EAF2FE] px-2.5 py-1 text-xs text-[#1A73E8]">{skill}</span>)}
                            {application.isAvailable && <span className="rounded-full bg-[#E7F4EA] px-2.5 py-1 text-xs text-[#287D3C]">Available</span>}
                          </div>
                        </div>
                      </div>
                      {application.projectApplied.status === "APPLIED" && (
                        <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
                        <div className="flex gap-2 sm:justify-end">
                          <button type="button" onClick={() => void updateApplicationStatus(application, "REJECTED")} disabled={applicationIdOf(application) == null || pendingAction === `application-${applicationIdOf(application)}`} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50">Reject</button>
                          <button type="button" onClick={() => void updateApplicationStatus(application, "APPROVED")} disabled={applicationIdOf(application) == null || pendingAction === `application-${applicationIdOf(application)}`} className="rounded-md bg-[#1A73E8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#155FC0] disabled:opacity-50">Accept</button>
                        </div>
                        {applicationIdOf(application) == null && <p className="text-xs text-[#8A8D98]">Reviewing isn't available for this application yet.</p>}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
                {applicationTotalPages > 1 && (
                  <div className="flex items-center justify-between border border-[#DDE3E8] bg-white px-4 py-3 text-sm">
                    <button type="button" onClick={() => void loadApplications(applicationPage - 1)} disabled={applicationsLoading || applicationPage === 0} className="font-semibold text-[#1A73E8] disabled:opacity-50">Previous</button>
                    <span>Page {applicationPage + 1} of {applicationTotalPages}</span>
                    <button type="button" onClick={() => void loadApplications(applicationPage + 1)} disabled={applicationsLoading || applicationPage + 1 >= applicationTotalPages} className="font-semibold text-[#1A73E8] disabled:opacity-50">Next</button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === "Participants" && (
          <section className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Initiative participants</h2>
                <p className="mt-1 text-sm text-[#676879]">Track people currently participating in your initiatives.</p>
              </div>
              <button type="button" onClick={() => void loadParticipants()} disabled={participantsLoading} className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
                Refresh
              </button>
            </div>
            {participantsError && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{participantsError}</p>}
            {participantsLoading ? (
              <p role="status" className="border border-[#DDE3E8] bg-white px-6 py-10 text-center text-sm text-[#676879]">Loading participants…</p>
            ) : participants.length === 0 && !participantsError ? (
              <div className="border border-dashed border-[#C3C6D4] bg-white px-6 py-12 text-center">
                <UsersRound className="mx-auto text-[#34A853]" size={30} />
                <h3 className="mt-4 text-lg font-semibold">No participants yet</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#676879]">Approved volunteers participating in your initiatives will appear here.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {participantGroups.map(([projectId, group]) => (
                  <section key={projectId} aria-labelledby={`initiative-participants-${projectId}`}>
                    <h3 id={`initiative-participants-${projectId}`} className="mb-3 text-base font-semibold">{group.title}</h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {group.participants.map((participant) => {
                        const name = [participant.volunteer.firstname, participant.volunteer.middleName, participant.volunteer.lastname].filter(Boolean).join(" ");
                        return (
                          <article key={participant.id} className="border border-[#DDE3E8] bg-white p-5">
                            <div className="flex items-start gap-3">
                              <Avatar src={participant.volunteer.profileUrl} alt="" className="h-10 w-10 rounded-full border border-[#DDE3E8] object-cover" fallback={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E7F4EA] text-[#287D3C]"><UserRound size={19} /></span>} />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-semibold">{name || "Volunteer"}</h4>
                                  <span className="rounded-full bg-[#F3FAFA] px-2.5 py-1 text-xs font-medium text-[#676879]">{participant.status.replace("_", " ")}</span>
                                </div>
                                {participant.reason && <p className="mt-2 text-sm leading-5 text-[#676879]">{participant.reason}</p>}
                                {participant.volunteer.phoneNumber && <a className="mt-2 inline-block text-sm text-[#1A73E8] hover:underline" href={`tel:${participant.volunteer.phoneNumber}`}>{participant.volunteer.phoneNumber}</a>}
                              </div>
                            </div>
                            {participant.volunteer.skills && participant.volunteer.skills.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {participant.volunteer.skills.map((skill) => <span key={skill} className="rounded-full bg-[#F3FAFA] px-2.5 py-1 text-xs text-[#676879]">{skill}</span>)}
                              </div>
                            )}
                            {participant.status === "IN_PROGRESS" && (
                              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E7EAEE] pt-3">
                                <button type="button" onClick={() => void updateParticipantStatus(participant, "COMPLETED")} disabled={pendingAction === `participant-${participant.id}` || participant.reviewable !== true} title={participant.reviewable === true ? undefined : "The API response does not provide completion eligibility."} className="rounded-md bg-[#34A853] px-3 py-2 text-sm font-semibold text-white hover:bg-[#287D3C] disabled:cursor-not-allowed disabled:opacity-50">Mark completed</button>
                                <button type="button" onClick={() => void updateParticipantStatus(participant, "REJECTED")} disabled={pendingAction === `participant-${participant.id}`} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50">Reject participant</button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "Contributions" && (
          <section className="mt-6">
            <div role="tablist" aria-label="Contributions" className="mb-5 inline-flex rounded-lg bg-[#EEF1F5] p-1">
              {([["received", "To my initiatives"], ["given", "My pledges"]] as const).map(([view, label]) => (
                <button key={view} type="button" role="tab" aria-selected={contributionView === view} onClick={() => setContributionView(view)}
                  className={`rounded-md px-4 py-2 text-sm font-medium transition ${contributionView === view ? "bg-white text-[#1A73E8] shadow-sm" : "text-[#676879] hover:text-[#323338]"}`}>
                  {label}
                </button>
              ))}
            </div>
            {contributionView === "given" ? <MyPledgesList /> : <>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Donations to your initiatives</h2>
                <p className="mt-1 text-sm text-[#676879]">Review what volunteers have pledged (items and services) and update each pledge's status.</p>
              </div>
              <button type="button" onClick={() => void loadDonations(donationPage)} disabled={donationsLoading} className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
                Refresh
              </button>
            </div>
            {donationsError && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{donationsError}</p>}
            {donationsLoading ? (
              <p role="status" className="border border-[#DDE3E8] bg-white px-6 py-10 text-center text-sm text-[#676879]">Loading donations…</p>
            ) : donations.length === 0 && !donationsError ? (
              <div className="border border-dashed border-[#C3C6D4] bg-white px-6 py-12 text-center">
                <HandHeart className="mx-auto text-[#34A853]" size={30} />
                <h3 className="mt-4 text-lg font-semibold">No donations to show</h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#676879]">Volunteer item pledges will appear here when someone applies to support an initiative.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {donations.map((donation) => (
                  <article key={donation.id} className="border border-[#DDE3E8] bg-white p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3FAFA] text-[#676879]" aria-hidden="true"><UserRound size={18} /></span>
                        <div>
                          {/* The API currently returns itemName and initiative as null; don't print "null" */}
                          <h3 className="font-semibold">{donation.itemName || "Pledged item"} <span className="font-normal text-[#676879]">× {donation.quantityDonated}</span></h3>
                          <p className="mt-1 text-sm text-[#676879]">
                            {donorName(donation) && <><span className="font-medium text-[#323338]">From {donorName(donation)}</span>{" · "}</>}
                            {donation.initiative?.title ? `${donation.initiative.title} · ` : ""}{donationStatusLabel[donation.status] ?? donation.status}
                          </p>
                          {donation.status === "Pending_acceptance" && !donorName(donation) && (
                            <p className="mt-1 text-xs text-[#8A8D98]">You'll see who pledged this once you accept it.</p>
                          )}
                          {/* Contact details only once the pledge is accepted (product decision): not for pledges still under review */}
                          {CONTACT_VISIBLE.has(donation.status) && (donation.donor?.phoneNumber || donation.donor?.email) && (
                            <p className="mt-1 text-sm text-[#676879]">
                              {donation.donor?.phoneNumber && <a href={`tel:${donation.donor.phoneNumber}`} className="text-[#1A73E8] hover:underline">{donation.donor.phoneNumber}</a>}
                              {donation.donor?.phoneNumber && donation.donor?.email && " · "}
                              {donation.donor?.email && <a href={`mailto:${donation.donor.email}`} className="text-[#1A73E8] hover:underline">{donation.donor.email}</a>}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {donation.status === "Pending_acceptance" && (
                          <>
                            <button type="button" onClick={() => void updateDonationStatus(donation, "Promised_Accepted")} disabled={pendingAction === `donation-${donation.id}`} className="rounded-md bg-[#1A73E8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#155FC0] disabled:opacity-50">Accept pledge</button>
                            <button type="button" onClick={() => void updateDonationStatus(donation, "Promise_Rejected")} disabled={pendingAction === `donation-${donation.id}`} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50">Reject</button>
                          </>
                        )}
                        {donation.status === "Promised_Accepted" && (
                          <>
                            <button type="button" onClick={() => void updateDonationStatus(donation, "Promise_Fulfilled")} disabled={pendingAction === `donation-${donation.id}`} className="rounded-md bg-[#34A853] px-3 py-2 text-sm font-semibold text-white hover:bg-[#287D3C] disabled:opacity-50">Mark fulfilled</button>
                            <button type="button" onClick={() => void updateDonationStatus(donation, "Promise_Rejected")} disabled={pendingAction === `donation-${donation.id}`} className="rounded-md border border-[#C3C6D4] px-3 py-2 text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50">Reject</button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
                {donationTotalPages > 1 && (
                  <div className="flex items-center justify-between border border-[#DDE3E8] bg-white px-4 py-3 text-sm">
                    <button type="button" onClick={() => void loadDonations(donationPage - 1)} disabled={donationsLoading || donationPage === 0} className="font-semibold text-[#1A73E8] disabled:opacity-50">Previous</button>
                    <span>Page {donationPage + 1} of {donationTotalPages}</span>
                    <button type="button" onClick={() => void loadDonations(donationPage + 1)} disabled={donationsLoading || donationPage + 1 >= donationTotalPages} className="font-semibold text-[#1A73E8] disabled:opacity-50">Next</button>
                  </div>
                )}
              </div>
            )}
            </>}
          </section>
        )}
      </div>

      <ConfirmDialog />
      {viewingInitiative && (
        <Modal onClose={() => setViewingInitiative(null)}>
          {/* The same details volunteers see, so creators can review their initiative the way others will */}
          <ProjectDetailsModal project={{ ...viewingInitiative, type: viewingInitiative.type ?? "Individual" } as unknown as ProjectProps} />
        </Modal>
      )}
      <Outlet context={{
        verificationStatus,
        verificationLoaded,
        onInitiativeCreated: () => { setActiveTab("My initiatives"); void loadInitiatives(0); },
        initiatives,
      } satisfies InitiativesOutletContext} />
    </main>
  );
};

/** Where a draft stands in admin review */
const ReviewBadge: React.FC<{ initiative: IndividualInitiativeProps }> = ({ initiative }) => {
  const state = draftReviewState(initiative);
  const style = {
    in_review: "bg-amber-50 text-amber-800",
    approved: "bg-green-50 text-green-700",
    rejected: "bg-red-50 text-red-700",
  }[state];
  const label = { in_review: "In review", approved: "Approved", rejected: "Not approved" }[state];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>{label}</span>;
};

/** What the creator should do next, in plain words */
const PAYMENT_HINTS = {
  confirming: { tone: "text-[#1A73E8]", text: "We're confirming your payment. Once it's confirmed this goes live automatically, so there's no need to pay again." },
  unfinished: { tone: "text-amber-700", text: "You started paying the Initiative Activation Fee but didn't finish. Continue payment picks up the same checkout, so you won't be charged twice." },
  failed: { tone: "text-red-700", text: "The last payment didn't go through, so this hasn't been published. Try again to pay." },
} as const;

const ReviewHint: React.FC<{ initiative: IndividualInitiativeProps; payment?: "none" | keyof typeof PAYMENT_HINTS }> = ({ initiative, payment = "none" }) => {
  const state = draftReviewState(initiative);
  if (state === "approved" && payment !== "none") {
    return <p className={`mt-1 text-xs ${PAYMENT_HINTS[payment].tone}`}>{PAYMENT_HINTS[payment].text}</p>;
  }
  const text = {
    in_review: "Our team is reviewing this initiative. We'll email you when it's approved, then you can publish it.",
    approved: "Approved. Publish it when you're ready for volunteers to apply.",
    rejected: "This initiative wasn't approved. We've emailed you the reason and what to do next.",
  }[state];
  return <p className="mt-1 text-xs text-[#676879]">{text}</p>;
};
