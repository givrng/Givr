import { useState, type ReactNode} from "react";
import type { ButtonProps, FeatureCardProps, MetricComponentProps, NavLinkProps, OrganizationComponentProps,  ProjectComponentProps, ProjectFormProps, ProjectProps } from "../interface/interfaces"
import { ArrowIcon, CalendarIcon, ClockIcon, DeleteBinIcon, GroupIcon, LocationIcon, PageLoader } from "./icons";
import { useConfirmAsk } from "./hooks/useConfirm";
import { useAlert } from "./hooks/useAlert";
import { useModal } from "./hooks/useModal";
import useAuthFetch from "./hooks/useAuthFetch";
import { CreateProject } from "./Organization/createProjectForm";
import ProjectDetailsModal from "./ProjectModalDetails";
import { Download, LucideShare2, ShieldCheck, Users, ZoomIn } from "lucide-react";
import  { useShareModal } from "./shareModal";
import { useApplicationForm } from "./Volunteer/useApplicationForm";
import { creatorIndividualName, isIndividualLed, projectOrganization, projectParticipantCount } from "../interface/interfaces";
import { ListingTypeTag } from "./ListingTypeTag";
import { eligibilityMessage, getInitiativeEligibility } from "../utils/initiativeEligibility";
import { VERIFY_IDENTITY_PATH } from "../utils/verification";
import { Link } from "react-router-dom";
import { useImageViewer } from "./hooks/useImageViewer";
import { downloadFile } from "../utils/fileDownload";
import { formatDisplayDate, toISODateInput } from "../utils/date";
import { pluralize } from "../utils/pluralize";
import { TabBadge } from "./TabBadge";

// --- Reusable Components ---

/**
 * A Button with its own onClick (Cancel, Continue with Google…) is a plain button, so it never also
 * submits the form it sits in. Without onClick it stays a submit button, which every form relies on.
 * Pass `type` to override.
 */
export const Button: React.FC<ButtonProps> = ({ children, variant, className = '', onClick, type = onClick ? "button" : "submit" }) => {
  // Adjusted base classes for a cleaner look matching the image
  const baseClasses = 'px-6 py-3 font-semibold rounded-lg transition duration-200 whitespace-nowrap';
  let disabled = false
  let variantClasses = '';
  switch (variant) {
    case 'primary':
      variantClasses = 'bg-[#1877F2] text-white hover:bg-[#156cd4] shadow-md';
      break;
    case 'secondary':
      // The "Post a project" button in the image is secondary: white background, light border, text-gray
      variantClasses = 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-300 shadow-md';
      break;
    case 'outline':
      // Used for the Sign Up button in the header
      variantClasses = 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-200';
      break;
    case 'green':
      variantClasses = 'bg-[#34A853] text-white hover:bg-green-700'
      break;
    case "disabled":
      variantClasses = 'bg-[#DAF0FF] text-gray-500'
      disabled=true
      break
    case 'void':
      variantClasses= ''
      break
    case "danger":
      variantClasses = 'bg-red-600 text-white'
      break
    default:
      variantClasses = 'bg-[#34A853] text-white hover:bg-[#156cd4] shadow-md';
  }

  return (
    <button type={type} className={`${baseClasses} ${variantClasses} ${className}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
};


export const NavLink: React.FC<NavLinkProps> = ({ label, href }) => (
  <a href={href} className="text-gray-600 hover:text-[#1877F2] transition duration-150 py-2 text-sm font-medium">
    {label}
  </a>
);


export const FeatureCard: React.FC<FeatureCardProps> = ({ title, description, icon, color }) => {
  let iconBgClass = '';
  let iconTextClass = '';

  switch (color) {
    case 'red':
      iconBgClass = 'bg-red-50';
      iconTextClass = 'text-red-500';
      break;
    case 'green':
      iconBgClass = 'bg-green-50';
      iconTextClass = 'text-green-500';
      break;
    case 'yellow':
      iconBgClass = 'bg-yellow-50';
      iconTextClass = 'text-yellow-600';
      break;
    case 'blue':
      iconBgClass = 'bg-blue-50';
      iconTextClass = 'text-[#1877F2]';
      break;
    case 'lock':
      iconBgClass = 'bg-red-50';
      iconTextClass = 'text-red-500';
      break;
    default:
      iconBgClass = 'bg-gray-50';
      iconTextClass = 'text-gray-500';
      break;
  }

  const cardBaseClasses = 'p-6 rounded-xl transition duration-300 h-full';


  return (
    <div className={cardBaseClasses}>
      <div className={`p-3 rounded-full inline-block mb-4 ${iconBgClass} ${iconTextClass}`}>
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-2 text-gray-800">{title}</h3>
      <p className="text-gray-500 leading-relaxed text-sm">{description}</p>
    </div>
  );
};


export const PlatformCategory: React.FC<FeatureCardProps> = ({ color, description, title, cta, action, footnote }) => {

  let listBgColor = "bg-[#1A73E8]";
  if (color == 'green') {
    listBgColor = 'bg-[#34A853]'
  }

  if (typeof description == 'object') {
    return (
      <div className='flex h-full w-full max-w-md mx-auto flex-col bg-white rounded-xl border border-blue-100 p-8 shadow-sm'>
        <h2 className='text-2xl font-bold text-gray-900 mb-6'>{title}</h2>

        <ol className='space-y-4'>
          {description.map((text, index) => <li key={index} className='flex gap-2 text-left'>
            <span className={`flex shrink-0 items-center justify-center w-6 h-6 rounded-full ${listBgColor} text-white text-sm font-medium`}>{index + 1}</span>
            <span className='text-gray-700 w-full'>{text}</span>
          </li>)}
        </ol>

        {footnote && (footnote.highlight ? (
          <p className='mt-6 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-left text-sm leading-relaxed text-blue-900'>
            <ShieldCheck size={18} aria-hidden="true" className='mt-0.5 shrink-0 text-[#1A73E8]' />
            <span>{footnote.text}</span>
          </p>
        ) : (
          <p className='mt-6 text-left text-sm leading-relaxed text-gray-600'>{footnote.text}</p>
        ))}

        {/* mt-auto keeps the buttons level when the cards have different numbers of steps */}
        <div className='mt-auto pt-8'>
          <Button variant={color == 'blue' ? 'primary' : 'green'} className='w-full py-3' onClick={action}>{cta}</Button>
        </div>
      </div>
    )
  }

}

export const Card: React.FC<{children: React.ReactNode}> = ({ children }) => (
  <div className="p-8 max-w-lg w-5/6 bg-white bg-opacity-90 backdrop-blur-sm rounded-xl shadow-2xl m-4">
    {children}
  </div>
);

/** Color map for MetricCard - avoids dynamic Tailwind classes that JIT can't resolve */
const METRIC_COLOR_MAP: Record<string, string> = {
  "#1A73E8": "text-[#1A73E8]",
  "#34A853": "text-[#34A853]",
  "#FBBC05": "text-[#FBBC05]",
  "#B86705": "text-[#B86705]",
  "#237238": "text-[#237238]",
};

/**Used to display the performance information */
export const MetricCard: React.FC<MetricComponentProps> = ({title, context, icon, value, className = "w-full ", color})=>{
  const isLoading = value === undefined || value === null || value === "" || value === "undefined";
  const colorClass = color ? METRIC_COLOR_MAP[color] ?? "text-gray-900" : "text-gray-900";

  return (
    <div className={`bg-white p-6 rounded-xl shadow-lg max-w-sm ${className}`}>

    <div className="flex justify-between items-center mb-4">
        <h2 className="text-sm font-bold text-gray-700">{title || "—"}</h2>
        {icon}
    </div>

    <div className="flex flex-col">
        {isLoading ? (
          <>
            <div className="h-8 w-16 bg-gray-200 rounded-md animate-pulse" />
            <div className="h-4 w-36 bg-gray-100 rounded-sm animate-pulse mt-2" />
          </>
        ) : (
          <>
            <span className={`text-2xl font-extrabold ${colorClass} leading-none`}>{value}</span>
            <span className="text-sm font-medium text-gray-500 mt-2">{context || "—"}</span>
          </>
        )}
    </div>
</div>
  )
}

/**Displays quick actions in title - content pairs */
export const Banner:React.FC<{className?:string; title:string; content:string}> = ({title, content})=>(
  <div
   className="p-3 transition duration-300 ease-in-out cursor-pointer w-full max-w-lg">

    <div className="flex justify-between items-center gap-x-2">
        <div className="flex flex-col">
            <h3 className="text-sm font-semibold leading-tight">{title}</h3>
            <p className="text-xs font-normal opacity-90 mt-1">{content}</p>
        </div>
        <ArrowIcon className="w-6 h-6"/>
    </div>
</div>
)

export const InfoCell:React.FC<{icon:ReactNode, info:string}> = ({icon, info})=>(
  <div className="flex items-center gap-2 text-sm text-gray-600">
    <span className="shrink-0">{icon}</span>
    <span className="min-w-0 flex-1 truncate">{info}</span>
  </div>

)

/**Displays an organization's information */
export const OrganizationCard: React.FC<OrganizationComponentProps> = (orgComponentProps)=>{
  const {confirmAsk, ConfirmDialog} = useConfirmAsk({})
  const {alertMessage, AlertDialog} = useAlert({isOrg:true})

  const handleApplication = async ()=>{
    const ok = orgComponentProps.hasVolunteered
      ? await confirmAsk({
          question: "Are you sure you want to cancel your application for this particular project?",
          trueAnswer: "Proceed",
          falseAnswer: "Cancel"
        })
      : await confirmAsk({
          question: "Are you sure you want to apply for this particular project?",
          trueAnswer: "Apply",
          falseAnswer: "Cancel"
        })

    if(ok){
      const orgName = orgComponentProps.name || "this organization";
      const message = orgComponentProps.hasVolunteered
        ? `Your application to ${orgName} has been cancelled`
        : `Your application to ${orgName} has been submitted`
      await alertMessage(message)
    }
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 w-full ">
      <div className="flex justify-between items-start mb-4">
        <div className="flex flex-col pr-4">
          <h3 className="text-xl font-bold text-gray-900 mb-1">{orgComponentProps.name}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{orgComponentProps.description}</p>
        </div>
        <div className="flex-shrink-0 flex space-x-2">
          {/* <span className="bg-blue-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
                Applied
            </span> */}
          <span
            className={`${orgComponentProps.status == "VERIFIED" ? "bg-green-600" : "bg-red-600"} text-white text-xs font-semibold px-3 py-1 rounded-full`}
          >
            {orgComponentProps.status}
          </span>
        </div>
      </div>


      <div className="flex flex-col justify-between gap-y-2">
        <div className="flex space-x-2">
          <span className="text-xs px-3 py-1 border border-gray-300 rounded-full text-gray-700">
            {orgComponentProps.organizationType}
          </span>
        </div>
        <div className="flex gap-x-2 justify-end">
          <Button variant="outline" onClick={()=>{
              // Only call if method is not null
              orgComponentProps.showOrganizationDetails && orgComponentProps.showOrganizationDetails({...orgComponentProps})
          }}>View</Button>
        </div>
        {orgComponentProps.hasVolunteered ? (
          <Button variant="outline" onClick={handleApplication}>
            {" "}
            Cancel Application
          </Button>
        ) : null}
      </div>
      <ConfirmDialog />
      <AlertDialog />
    </div>
  );
}

/**Displays details of a project */
export const ProjectCard:React.FC<ProjectComponentProps> = ({ id, title, organization, specialRequirements,applicationDeadline,description,categories, attendanceHours, location,address,requiredSkills, maxVolunteers, startDate, endDate,status, totalApplicants, totalParticipants, creator, reviewStatus, superVolunteer, manage=false, applied=false, isOrganization=false, isDraft=false, onEdit, onDelete, onPublish, projectFlierUrl, projectCardUrl, rating, broadcastEnabled, createdAt, updatedAt, type})=>{

  const [displayForm, setDisplayForm] = useState(false)
  const {modal, DisplayModal, close: closeModal} = useModal()
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const {API} = useAuthFetch(isOrganization? "organization": "volunteer")
  const {API: individualAPI} = useAuthFetch("individual")
  const isInitiative = isIndividualLed(type)
  const {openImage, ImageViewerModal} = useImageViewer()

  const project:ProjectProps = {
    id,
    title, organization, 
    specialRequirements,applicationDeadline,
    description,categories, attendanceHours, 
    location,address,requiredSkills, maxVolunteers, 
    startDate, endDate,status, totalApplicants, totalParticipants, creator, reviewStatus,
    superVolunteer, projectFlierUrl, projectCardUrl,
    rating, broadcastEnabled, createdAt, updatedAt, type
  }

  const {openShare, ShareModalComponent} = useShareModal()
  const {alertMessage, AlertDialog} = useAlert({isOrg: isOrganization})
  // Makes request to backend to get organization information
  const handleView = ()=>{
    modal(<ProjectDetailsModal project={project} checkEligibility={!isOrganization}/>)

  }
  // const {state, lga} = location

  const closeEditing = ()=>{
    setIsEditing(false);
  }
  

  const handleShareProject = async ()=>{
    try{
      setIsLoading(true)
      let response = await API().get(`/share/project/${project.id}`);
      let url = response.data as string

      // Open share modal only when there's a link
      openShare({
        text: "",
        title: project.title, 
        url
      })
      
    }catch(err){
      await alertMessage("Failed to create link")
    }finally{
      setIsLoading(false)
    }
  }
  // Project data to prepopulate when editing
  const projectData:ProjectFormProps = {
    id: id,
    title: title,
    startDate: toISODateInput(startDate),
    attendanceHours: attendanceHours,
    categories: categories,
    applicationDeadline: toISODateInput(applicationDeadline),
    description: description?description:"",
    endDate: toISODateInput(endDate),
    location,
    maxVolunteers: maxVolunteers,
    address,
    requiredSkills: requiredSkills,
    specialRequirements: specialRequirements,
    projectFlierUrl: projectFlierUrl,
  }

  const {openApplicationForm, ApplicationModal} = useApplicationForm()
  
  const handleApply = async ()=>{
    // Initiatives: check verification and ownership before the form, not after it's been filled in
    if(isInitiative){
      setIsLoading(true)
      const eligibility = await getInitiativeEligibility({ volunteer: API(), individual: individualAPI() }, id)
      setIsLoading(false)
      const notice = eligibilityMessage(eligibility)
      if(notice){
        modal(<div role="alertdialog" aria-labelledby={`apply-blocked-${id}`} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h2 id={`apply-blocked-${id}`} className="text-lg font-bold text-gray-900">{notice.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">{notice.body}</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>Close</Button>
            {notice.canVerify && <Link to={VERIFY_IDENTITY_PATH} onClick={closeModal} className="rounded-lg bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Verify & unlock access</Link>}
          </div>
        </div>)
        return
      }
    }
    setDisplayForm(true)

    openApplicationForm({
      onCancel: ()=>setDisplayForm(false),
      projectId: id,
      organization: projectOrganization({ creator, organization })?.name || creatorIndividualName({ creator }) || undefined,
      projectType: type
    })
  }
  const statusStyles: Record<string, string> = {
    OPEN: "bg-green-100 text-green-700 ring-1 ring-green-200",
    ONGOING: "bg-blue-100 text-blue-700 ring-1 ring-blue-200",
    COMPLETED: "bg-gray-100 text-gray-600 ring-1 ring-gray-200",
    DRAFT: "bg-amber-100 text-amber-700 ring-1 ring-amber-200",
  };
  const flierUrl = projectFlierUrl || projectCardUrl;
  const dateLabel = formatDisplayDate(startDate);
  const deadlineLabel = formatDisplayDate(applicationDeadline);
  const locationLabel = location?.lga || location?.state
    ? [location?.lga, location?.state].filter(Boolean).join(", ")
    : address || "Location not specified";
  const volunteersLabel = maxVolunteers != null && maxVolunteers > 0
    ? `${pluralize(maxVolunteers, "volunteer")} needed`
    : "Volunteers needed: -";
  const participantsLabel = pluralize(projectParticipantCount({ totalParticipants, totalApplicants }), "participant");
  const creatorOrganization = projectOrganization({ creator, organization })
  const creatorName = creatorOrganization?.name || creatorIndividualName({ creator })

  // Individual-led initiatives get their own look so they're recognizable at a glance in mixed lists
  const cardTone = isInitiative && !isOrganization
    ? "border-[#BFD6F8] bg-gradient-to-b from-[#EAF2FE]/70 to-white hover:border-[#1A73E8]/50"
    : "border-gray-200 bg-white hover:border-blue-200"
  return <div className={`relative flex flex-col overflow-hidden rounded-2xl border shadow-sm transition-all duration-300 hover:shadow-lg w-full ${cardTone}`}>
    {isInitiative && !isOrganization && <div className="h-1.5 w-full bg-[#1A73E8]" aria-hidden="true" />}
    {isLoading && <PageLoader/>}
    {isEditing?<CreateProject onClose={closeEditing} projectData={projectData} isCreating={false} onSuccessfulEdit={onEdit}/>:<>
      {isDraft&&<button
      type="button"
      className="absolute top-2 right-2 z-10
      rounded-full
      border border-red-200 bg-white
      p-1.5
      text-red-500
      cursor-pointer
      shadow-sm
      transition-all duration-200
      hover:bg-red-500
      hover:text-white
      hover:scale-110"
      onClick={()=>{
        if(onDelete)
          onDelete(id, title)
      }}
      ><DeleteBinIcon/></button>}
      {flierUrl && (
        <div className="group/img relative w-full overflow-hidden cursor-pointer">
          <img
            src={flierUrl}
            alt={`${title} flier`}
            className="w-full h-44 object-cover transition-transform duration-500 group-hover/img:scale-105"
            onClick={() => openImage({ url: flierUrl, title, downloadName: `${title}-flier` })}
          />
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); openImage({ url: flierUrl, title, downloadName: `${title}-flier` }); }}
              className="inline-flex items-center gap-1.5 bg-white text-gray-800 text-xs font-semibold px-3 py-1.5 rounded-lg shadow hover:bg-gray-100"
            >
              <ZoomIn size={14} /> View
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); void downloadFile(flierUrl, `${title}-flier`); }}
              className="inline-flex items-center gap-1.5 bg-white text-gray-800 text-xs font-semibold px-3 py-1.5 rounded-lg shadow hover:bg-gray-100"
            >
              <Download size={14} /> Download
            </button>
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-base font-bold leading-snug text-gray-900">{title || "—"}</h3>
            {!isOrganization && <p className="mt-0.5 truncate text-sm font-medium text-gray-500">{creatorName || (isInitiative ? "Verified individual" : "—")}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isOrganization && <ListingTypeTag type={type} />}
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${statusStyles[status] || statusStyles.DRAFT}`}>
              {status || "—"}
            </span>
            {status != "DRAFT" && (
              <button type="button" onClick={handleShareProject} className="text-gray-400 transition-colors hover:text-blue-600" aria-label="Share project">
                <LucideShare2 size={16}/>
              </button>
            )}
          </div>
        </div>

        {description && (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-gray-500">{description}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-1.5">
          {categories && categories.length > 0
            ? (<>
                {categories.slice(0, 3).map((cat, i)=>(<span key={i} className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-600">{cat}</span>))}
                {categories.length > 3 && <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-gray-400">+{categories.length - 3}</span>}
              </>)
            : <span className="text-xs text-gray-400">No categories assigned</span>
          }
        </div>

        <div className="mt-auto flex flex-col gap-1.5 border-t border-gray-100 pt-4 text-xs font-medium text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <LocationIcon className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0 truncate">{locationLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0 truncate">{participantsLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <GroupIcon className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0 truncate">{volunteersLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarIcon className="h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0 truncate">Starts {dateLabel}</span>
          </span>
          {applicationDeadline && (
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="min-w-0 truncate">Apply by {deadlineLabel}</span>
            </span>
          )}
          {superVolunteer && (
            <span className="min-w-0 truncate">Super Volunteer: <span className="font-semibold text-gray-800">{superVolunteer}</span></span>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Button variant="outline" className="w-full" onClick={handleView}>View Details</Button>
          {!isOrganization ? (
            !applied ? (
              <Button variant="primary" className="w-full" onClick={() => { void handleApply() }}>Apply Now</Button>
            ) : (
              <Button variant="disabled" className="w-full">Applied</Button>
            )
          ) : (
            status !== "COMPLETED" && (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setIsEditing(true)}>Edit</Button>
                {isDraft && (
                  <Button variant="green" className="flex-1" onClick={() => { if (onPublish) onPublish(id, title); }}>
                    Publish
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* Volunteer can views details of an organization after applying, therefore, application form should not be shown */}
      {(displayForm && (!manage || !applied))&& <ApplicationModal/>}
      <DisplayModal/>
    </>}
    <ShareModalComponent/>
    <AlertDialog/>
    <ImageViewerModal/>
</div>
}


{/*Highlights only active button, used for navigation, allowing user toggle*/}
export const RadioButton: React.FC<{children: React.ReactNode;  value?:string; activeSyle?:string; inActiveStyle?:string; active?: boolean; onClick?: (event:React.MouseEvent<HTMLButtonElement>) => void; notificationCount?:number; /** Count bubble for things waiting on the user */ badge?: number | null}> = ({ children, active, onClick, activeSyle, inActiveStyle, value, badge}) => {
  let activeStyle_ = activeSyle;
  let notActiveStyle = inActiveStyle;

  if(!activeSyle)
    activeStyle_ = "bg-white rounded-xl w-full text-black shadow-md rounded-t-lg py-2"
  if(!inActiveStyle)
    notActiveStyle = "bg-[#E7E9EF] w-full rounded-xl text-gray-600 hover:bg-gray-300 py-2"

  return (
        <button
        onClick={onClick}
        className={`relative z-10 flex items-center justify-center gap-2 px-4 text-sm font-semibold transition-all
            ${active
            ? activeStyle_
            : notActiveStyle}`}
        value={value}
        >
        <span>{children}</span>
        <TabBadge count={badge} />
        </button>
    );
};