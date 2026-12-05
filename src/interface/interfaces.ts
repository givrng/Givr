import type { ReactNode } from "react";

export interface NavLinkProps {
  label: string;
  href: string;
}

export interface ButtonProps {
  children: React.ReactNode;
  variant: 'primary' | 'secondary' | 'outline'| 'green'|'disabled'|'void'|'danger';
  onClick?: (E?:React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  /** Defaults to "button" when onClick is set, otherwise "submit" (see Button) */
  type?: "button" | "submit" | "reset";
}

export interface FeatureCardProps {
  title: string;
  description: string | Array<string>;
  icon?: React.ReactNode;
  color: 'red' | 'green' | 'yellow' | 'blue' | 'lock';
  cta?:string
  action?:()=>void
  /** A line under the steps. highlight: shown as a callout, for something people must not miss */
  footnote?: { text: string; highlight?: boolean }
}

export interface Cards {
    icon?: string;
    header: string;
    content: string | string[]
}

export interface LabeledIcon {
    icon: string;
    label: string;
    altText: string
}

// Sign in
export interface SignInFormProps extends BasicNatigationProps {
    onSignInAttempt: (email: string, pass: string) => Promise<number>;
    onSignInWithGoogle: ()=>Promise<void>;
    redirect?:string|null;
}

export interface BasicNatigationProps{
  onToSignUp?: ()=> void;
  onToSignIn?: ()=> void
  onToInterest?:()=>void;
  onToDashboard?: ()=>void;
  onToVolunteerSignUp?: ()=>void;
  onToOrgSignUp?:()=>void;
  onToIndividualSignUp?: () => void;
  toForgotPassword?:string;
  toSignUp?:string;
  toVolunteerDetails?:string;
  toDashBoard?:string;
  toOppurtunities?:string;
  isOrganization?:boolean;
}
export interface MetricProps{
  title: string;
  icon: ReactNode;
  value: string;
  context: string;
  color?:string;
  projects?:VolunteerProjectApplicationProps[]
}

export interface MetricComponentProps extends MetricProps{
  className?:string
}

export interface location{
  state:string;
  lga:string;
}

export interface ProjectProps{
  id: number;
  title: string;
  /** Older responses; current ones carry the organization in creator.organization (read via projectOrganization) */
  organization?:OrganizationProps;
  /** ProjectResponseDto.creator: organization for projects, individual for initiatives */
  creator?: ProjectCreator | null;
  status: "OPEN" | "ONGOING" | "COMPLETED"| "DRAFT";
  startDate: string;
  endDate:string;
  attendanceHours: {
    from:string;
    to:string;
  };
  location: location;
  /** Renamed totalParticipants by the API; read via projectParticipantCount */
  totalApplicants?: number;
  totalParticipants?: number;
  /** Admin review of an initiative (null on listings created before reviews existed) */
  reviewStatus?: ReviewStatus | null;
  maxVolunteers: number;
  categories: string[];
  superVolunteer?:string;
  applicationDeadline:string;
  description?:string;
  specialRequirements:string;
  requiredSkills:string[];
  createdAt?:string;
  updatedAt?:string;
  address?:string;
  broadcastEnabled?:boolean;
  rating?:number;
  projectFlierUrl?: string;
  projectCardUrl?: string;
  // Who created the listing: "Individual" for initiatives (which share the project shape), "Organization" for projects
  type?: ProjectType;
  }

/**
 * ProjectResponseDto.type. The API renamed "Project"/"Initiative" to "Organization"/"Individual";
 * the old values are still accepted so cached responses and older deployments keep working.
 */
export type ProjectType = "Organization" | "Individual" | "Project" | "Initiative";

/** True for listings created by an individual (initiatives), whichever name the API uses */
export const isIndividualLed = (type?: string | null) => type === "Individual" || type === "Initiative";

export type ReviewStatus = "Approved" | "Rejected" | "Pending";

/** The public face of an initiative's creator (VolunteerDto). Contact fields exist in the API but are never shown */
export interface CreatorIndividual {
  volunteerId?: string;
  firstname?: string | null;
  middleName?: string | null;
  lastname?: string | null;
  profileUrl?: string | null;
}

export interface ProjectCreator {
  organization?: OrganizationProps | null;
  individual?: CreatorIndividual | null;
}

/** The organization behind a project, from the current (creator) or older (organization) response shape */
export const projectOrganization = (project: Pick<ProjectProps, "creator" | "organization">) =>
  project.creator?.organization ?? project.organization ?? undefined;

/** Name of the individual who created an initiative, or "" when unknown */
export const creatorIndividualName = (project: Pick<ProjectProps, "creator">) =>
  [project.creator?.individual?.firstname, project.creator?.individual?.lastname].map((part) => part?.trim()).filter(Boolean).join(" ");

/** Participant count: totalParticipants now, totalApplicants in older responses */
export const projectParticipantCount = (project: Pick<ProjectProps, "totalParticipants" | "totalApplicants">) =>
  project.totalParticipants ?? project.totalApplicants ?? 0;

/** A service or item an initiative needs (InitiativeResourceDto); quantity is people for services */
export interface InitiativeResource{
  resource:string;
  resourceId:string;
  /** How many are needed (people for services) */
  quantity:number;
  /** Items: how many were actually received (fulfilled pledges only). Services: how many volunteers were approved. Response-only: never send it back */
  quantityDonated?:number;
}

/** Counted-so-far (received items, or approved people for services) against needed. Safe with missing or odd values */
export const resourceProgress = (need: Pick<InitiativeResource, "quantity" | "quantityDonated">) => {
  const needed = Math.max(0, Math.trunc(Number(need.quantity)) || 0);
  const received = Math.max(0, Math.trunc(Number(need.quantityDonated)) || 0);
  return { needed, received, remaining: Math.max(0, needed - received), complete: needed > 0 && received >= needed, percent: needed > 0 ? Math.min(100, Math.round((received / needed) * 100)) : 0 };
};

/** GET /volunteer/initiative/{id}/resources */
export interface InitiativeResources{
  items:InitiativeResource[];
  services:InitiativeResource[];
  media?:{ mediaType:"Video"; mediaUrl:string };
}

/** A physical item a project or initiative is asking supporters to provide */
export interface ItemNeed{
  name:string;
  quantity:number;
  description?:string;
}


export interface ProjectFormProps{
  id?:number;
  title:string;
  description:string;
  categories:string[];
  maxVolunteers:number;
  startDate:string;
  endDate:string;
  attendanceHours:{
    from:string;
    to:string;
  };
  applicationDeadline:string;
  location: {
    state:string;
    lga:string;
  }
  address?:string;
  requiredSkills:string[];
  specialRequirements:string;
  projectFlierUrl?: string;
}

export interface ProjectComponentProps extends ProjectProps{
  className?:string;
  manage?:boolean;
  applied?:boolean;
  isDraft?:boolean;
  isOrganization?:boolean;
  onDelete?:(projectId:number, title:string)=>void;
  onEdit?:(prj:ProjectProps)=>void;
  onPublish?:(projectId:number, title:string)=>void;
}
// The only ID types the backend accepts (VolunteerVerificationDto / ContactVerification enum)
export const ID_TYPES = ["NIN", "DL"] as const;
export type IdType = typeof ID_TYPES[number];
export type VerificationStatus =  "VERIFIED" | "UNVERIFIED"| "PENDING";
// Full set returned for volunteer/individual accounts (VolunteerProfile.verificationStatus); null until started
export type IndividualVerificationStatus = VerificationStatus | "AUTOMATIC_VERIFICATION_FAILED" | "AUTOMATIC_VERIFICATION_SUCCEEDED" | "AUTOMATIC_VERIFICATION_PENDING";
export interface OrganizationProps{
  organizationId?:string;
  name?: string;
  description?:string;
  location?:location;
  category?:string[];
  status?: VerificationStatus;
  numOfActiveProjects?:number;
  website?:string;
  address?:string;
  activeProjects?: ProjectProps[]
  cacRegNumber?:string;
  rating?:number;
  profileCompleted?:boolean;
  profileUrl?:string;
  cacDocUrl?:string;
  contactVerification?:{
    idType?: IdType,
    idNumber?: string;
    docImgUrl?: string;
    usrImgUrl?:string;
  }
  dateOfBirth?:string;
  contactFirstname?:string;
  contactLastname?:string;
}

export interface OrgContantProfileProps{
  contactFirstname:string;
  contactLastname:string;
  contactMiddleName:string;
  phoneNumber:string;
  contactPersonProfileUrl: string;
  email:string;
  emailEditable: boolean;
  emailVerified:boolean;
}
export interface OrganizationProfileProps{
  organizationContact: OrgContantProfileProps;
  organization: OrganizationProps;
}

export type EmailExistProps = {
  email:String;
  exists:boolean;
}

export interface MyCertificationProps {
  id?: string;
  title?: string;
      organization?: OrganizationProps;
  earned?: string;
  hoursContributed?: number;
  userName?: string;
  role?: string;
}
export interface MyVolunteeringProps {
  id?: string;
  organization?: OrganizationProps;
  project:ProjectProps;
  status?: "IN_PROGRESS" | "COMPLETED";
  rating?:number;
  reviewable?:boolean;
}


export interface ProfileProps {
  id?: string;
  firstname?: string;
  middleName?:string;
  lastname?:string;
  profileUrl?: string;
  location?: location;
  rating?: string | number | undefined;
  skills: string[];
  interests?: string[];
  phoneNumber?:string;
  phoneIsVerified?: boolean;
  emailIsVerified?: boolean;
  role?: "VOLUNTEER"|"ORGANIZATION";
  emailEditable?: boolean;
  email?:string;
  createdAt?:string;
  certificates?: CertificateDto[];
  /** Identity verification; required to create initiatives */
  verificationStatus?: IndividualVerificationStatus | null;
};

export interface BadgeProps {
  id: number;
  icon: React.ReactNode;
  description: string;
  earned?: boolean;
};


export interface OrganizationComponentProps extends OrganizationProps{
  hasVolunteered?: boolean;
  organizationType?:string;
  showOrganizationDetails?: (organization: OrganizationProps)=>void;
}


export interface DashboardProps{
  metrics?: MetricProps[];
  projects?: ProjectProps[];
  className?:string
  profileCompleted?:boolean ;
  triggerAction?:(action:VolunteerQuickActions)=>void
  orgTriggerAction?: (action: OrganizationQuickActions)=>void
  hasMounted:()=>void;
}


export type NavTypes = "Dashboard" | "Find Opportunities"| "My Volunteering"| "Profile & Achievements";
export type VolunteerQuickActions = "Initiatives"| "View Organizations" | "Update Profile"|""

export type OrganizationNavTypes = "Dashboard" | "Project Management" | "Applications" | "Profile"
export type OrganizationQuickActions = "Create New Project"| "Review pending applications"| "Edit Profile"

export interface VolunteerProfileProps{
  firstname:string;
  lastname:string;
  middleName:string;
  email:string;
  location:location;
  phoneNumber:string;
  skills:string[]
  profileUrl:string;
}

export interface FormDataProps{
  firstname: string;
  middlename: string;
  lastname: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  location: {
    state: string;
    lga:string;
  }
  interests: string[];
  profileUrl:string;
}


export interface VolunteerProjectApplicationProps{
  id?:number;
  /** ProjectAppliedDto.volunteer is a string in the spec */
  volunteer?:number | string;
  project?:number;
  status:'APPLIED'|"APPROVED"|"REJECTED";
  title?:string;
  appliedAt:string;
}

export interface VolunteerDashboardProps{
  firstname:string;
  profileCompleted:boolean;
  projectApplications:VolunteerProjectApplicationProps[]
}
interface skillProps{
  name:string;
}

export interface VolunteerProps{
  volunteerId:string;
  firstName?:string;
  middleName:string;
  lastname:string;
  phoneNumber:string;
  email:string;
  skills:skillProps[];
}

export interface ProjectApplicationProps{
  id: number;
  project:ProjectProps;
  status: string;
  appliedAt:string;
  applicationReason:string;
  availableDays:string;
}

export interface VolunteerApplicationProps{
  /** VolunteerApplicationDto.applicationId, which accept/reject expect (string in the spec, holding a number) */
  applicationId?: string | number | null;
  /** Older responses' name for applicationId */
  id?: number | null;
  firstname:string;
  lastname:string;
  skills:string[];
  reason:string;
  isAvailable?: boolean;
  specialSkills?:string[];
  aboutVolunteer?: string;
  additionalInfo?:string;
  profileUrl?:string;
  projectApplied: VolunteerProjectApplicationProps
}

export type ParticipationStatus = "IN_PROGRESS" | "COMPLETED" | "REJECTED"
export interface ParticipantProps{
  id:number;
  status: ParticipationStatus;
  project: ProjectProps;
  reviewable?:boolean;
  endDate?:string;
  volunteer: ProfileProps;
  reason:string;
  // Optional: participants who applied before this field was introduced won't have it
  phoneNumber?:string | null;
}

export type organizationType = "NGO/Non profit" | "Community Group" | "Religious Group"| "Educational Institution" | "Government Agency"|"Corporate Foundation"|""

export interface OrganizationSignupProps{
  email:string;
  password:string;
  confirmPassword:string;
  contactFirstname:string;
  contactLastname:string;
  contactMiddleName:string;
  phoneNumber:string;

  location: {
    state:string;
    lga:string;
  }
  address:string;
  organizationName:string;
  organizationType:organizationType;
  cacRegNumber:string;
  driversLicenseNumber:string;
  description:string;
}

export interface ProjectMap {
  draftProjects: ProjectProps[];
  openProjects: ProjectProps[];
  ongoingProjects: ProjectProps[];
  completedProjects: ProjectProps[];
  closedProjects: ProjectProps[];
}

export const projectStatuses= ["DRAFT", "OPEN", "ONGOING", "COMPLETED"] as const


export interface OrganizationDashboardProps {
  name:string;
  projects: ProjectMap;
  rating: number;
  applicationStats: {
    numApplied:number;
    numApproved:number;
    numRejected:number;
  }
  status:VerificationStatus;
}

export type IndividualInitiativeStatus = "DRAFT" | "OPEN" | "CLOSE" | "ONGOING" | "COMPLETED" | "ALL";

export interface IndividualInitiativeProps {
  id: number;
  title: string;
  description?: string;
  status: IndividualInitiativeStatus;
  startDate?: string;
  endDate?: string;
  totalApplicants?: number;
  maxVolunteers?: number;
  items?: InitiativeResource[];
  services?: InitiativeResource[];
  /** mediaUrl comes back null from the list endpoint; /volunteer/initiative/{id}/resources has it */
  media?: { mediaType: "Video"; mediaUrl: string | null };
  // The rest of InitiativeResponseDto, used to prefill the edit form
  categories?: string[];
  location?: location;
  address?: string;
  applicationDeadline?: string;
  attendanceHours?: { from?: string; to?: string };
  requiredSkills?: string[];
  specialRequirements?: string;
  projectFlierUrl?: string | null;
  type?: ProjectType;
  reviewStatus?: ReviewStatus | null;
  totalParticipants?: number;
  creator?: ProjectCreator | null;
}

export type IndividualDonationStatus = "Pending_acceptance" | "Promised_Accepted" | "Promise_Fulfilled" | "Promise_Rejected";

export interface IndividualDonationProps {
  id: string;
  itemName: string;
  /** MinimalInitiativeDto now ({initiativeId, title, createdAt}); older responses sent the full initiative with `id` */
  initiative?: { initiativeId?: number; id?: number; title?: string; createdAt?: string } | null;
  status: IndividualDonationStatus;
  quantityDonated: number;
  /** DonationDto.donor (VolunteerDto): who pledged. Contact details are only shown once the pledge is accepted */
  donor?: DonationDonor | null;
}

export interface DonationDonor {
  volunteerId?: string;
  firstname?: string | null;
  middleName?: string | null;
  lastname?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
}

export interface IndividualApplicationProps {
  /** VolunteerApplicationDto.applicationId: what accept/reject take. A string in the spec, holding a number */
  applicationId?: string | number | null;
  /** Older responses' name for applicationId. (projectApplied.id is the initiative's id, never the application's) */
  id?: number | null;
  firstname: string;
  lastname: string;
  skills: string[];
  reason: string;
  isAvailable?: boolean;
  specialSkills?: string[];
  aboutVolunteer?: string;
  additionalInfo?: string;
  profileUrl?: string;
  projectApplied: {
    /** The initiative applied to, not the application */
    id: number;
    /** Applicant's user id */
    volunteer?: string;
    status: "APPLIED" | "APPROVED" | "REJECTED";
    title: string;
    appliedAt: string;
  };
}

export interface IndividualParticipationProps {
  id: number;
  status: ParticipationStatus;
  project: {
    id: number;
    title: string;
    startDate?: string;
    endDate?: string;
    status?: string;
  };
  volunteer: {
    firstname?: string;
    middleName?: string;
    lastname?: string;
    profileUrl?: string | null;
    phoneNumber?: string | null;
    skills?: string[];
    location?: location;
  };
  reviewable?: boolean;
  reason?: string;
  endDate?: string;
}

/** GET /organization/projects/stats and /individual/initiative/stats. For organizations the donation counts are always 0 */
export interface ProjectStats {
  /** Organization: projects in DRAFT. Individual: initiatives with reviewStatus Approved */
  publishableProjects: number;
  /** Applications with status APPLIED */
  pendingApplications: number;
  /** Individual only: donations in Pending_acceptance */
  pendingDonations: number;
  /** Individual only: donations in Promised_Accepted */
  acceptedDonations: number;
}

export interface PagedResponse<T> {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

export type UserTypes = "volunteer"|"organization"|"individual"|"";

export type OtpPurpose = "EMAIL_VERIFICATION" | "PASSWORD_UPDATE"

// Qore Id verification

// types/qoreid.ts

export interface QoreIdApplicantData {
  firstname?: string;
  lastname?: string;
  phone?: string;
  email?: string;
  middlename?: string;
  [key: string]: string | undefined;
}

export interface QoreIdSuccessResponse {
  status: 'success';
  jobId: string;
  customerReference: string;
  livenessScore?: number;
  verificationStatus?: string;
  sessionId?: string;
  timestamp: string;
  // Additional fields based on product code
  bvnData?: Record<string, unknown>;
  documentData?: Record<string, unknown>;
}

export interface QoreIdErrorResponse {
  status: 'error';
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface QoreIdExitResponse {
  status: 'exit';
  reason: 'user_closed' | 'timeout' | 'error';
  sessionId?: string;
}

export type QoreIdCallbackResponse =
  | QoreIdSuccessResponse
  | QoreIdErrorResponse
  | QoreIdExitResponse;

export type QoreIdEnvironment = 'production' | 'sandbox';

export interface QoreIdLivenessCheckProps {
  clientId: string;
  customerReference: string;
  applicantData?: QoreIdApplicantData;
  onSuccess?: (response: QoreIdSuccessResponse) => void;
  onError?: (error: QoreIdErrorResponse) => void;
  onExit?: (response: QoreIdExitResponse) => void;
  hideButton?: boolean;
  buttonText?: string;
  buttonClassName?: string;
  environment?: QoreIdEnvironment;
  productCode?: QoreIdProductCode;
}

export type QoreIdProductCode =
  | 'liveness'
  | 'liveness_bvn'
  | 'liveness_drivers_license'
  | 'liveness_nin'
  | 'liveness_passport'
  | 'liveness_ocr'
  | 'liveness_voters_card'
  | 'liveness_nin_slip';

// Extend Window interface for QoreId SDK
declare global {
  interface Window {
    QoreIDWebSdk?: {
      start: () => void;
      stop: () => void;
    };
    QoreIdRegenerateSDK?: () => void;
  }
}


export interface QoreIdSDKMessageEvent extends MessageEvent {
  data: {
    type: 'QOREID_SDK_CALLBACK';
    status: 'success' | 'error' | 'exit';
    response: QoreIdCallbackResponse;
  };
}

export interface ComingSoonProps {
  title?: string;
  subtitle?: string;
  primaryColor?: string;
  dashboardPath?: string;
  buttonLabel?: string;
}

// Certificate-related interfaces
export interface CertificateDto {
  certId: string;
  certUrl: string;
  organizationName: string;
  projectTitle: string;
  issuedAt: string;
}

export interface PageMeta {
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
}

export interface PagedModelParticipationDto {
  content: ParticipantProps[];
  page: PageMeta;
}

export interface BatchCertificateRequest {
  participants: number[];
}

export interface CertificateVerificationResponse {
  certificate: CertificateDto;
  volunteerFirstName: string;
  volunteerLastName: string;
  volunteerMiddleName: string;
}

/**
 * The numeric id accept/reject expect, from applicationId (current) or id (older responses).
 * Null when neither is a usable number: never fall back to projectApplied.id, which identifies the project.
 */
export const applicationIdOf = (application: { applicationId?: string | number | null; id?: number | null }): number | null => {
  const raw = application.applicationId ?? application.id;
  if (raw == null || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
};
