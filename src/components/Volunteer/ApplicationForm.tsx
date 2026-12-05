import React, { useEffect, useState } from 'react';
import { Info, LucideMinus, LucidePlus, LucideSend, LucideX } from 'lucide-react';
import { useConfirmAsk } from '../hooks/useConfirm';
import useAuthFetch from '../hooks/useAuthFetch';
import { useAlert } from '../hooks/useAlert';
import { LoadingEffect } from '../icons';
import { Dialog, DialogBody, DialogFooter } from '../Dialog';
import { NeedProgress } from '../NeedProgress';
import { isValidPhoneNumber, PHONE_MAX_DIGITS, PHONE_MIN_DIGITS, sanitizePhoneInput } from '../../utils/phone';
import { parseQuantity } from '../../utils/items';
import { isIndividualLed, resourceProgress, type InitiativeResource, type InitiativeResources, type ProjectType } from '../../interface/interfaces';

/**
 * Interface for the component props
 */
export interface ApplicationFormProps {
  onCancel: () => void;
  organization?: string;
  projectId: number;
  // Initiatives accept item/service pledges and use their own apply endpoint
  projectType?: ProjectType;
}

/** An item pledge, keyed by the initiative resource it answers */
type ItemPledge = { resourceId: string; resource: string; quantity: number };

/**
 * Interface for the application form state
 */
interface ApplicationFields {
  projectId: number;
  aboutMe: string;
  reason: string;
  mySkills: string[];
  isAvailable: boolean | null;
  additionalInfo: string;
  phoneNumber: string;
  itemPledges: ItemPledge[];
  // resourceIds of the services the volunteer offers to help with
  serviceIds: string[];
}

/**
 * Configuration for form fields to ensure type-safe mapping
 */
interface FieldConfig {
  id: keyof Omit<ApplicationFields, 'projectId' | 'isAvailable' | 'phoneNumber' | 'itemPledges' | 'serviceIds'>;
  label: string;
  placeholder: string;
  required?: boolean;
}

/**
 * The application form, shown in a dialog for both organization projects and initiatives.
 * Defined at module level (not inside the hook) so re-renders of the page never remount it mid-typing.
 */
export const ApplicationForm: React.FC<ApplicationFormProps> = ({ onCancel, organization,  projectId, projectType = "Organization" }) => {
    const isInitiative = isIndividualLed(projectType)
    // Initiatives are run by a person, not an organization: every message says who will actually read it
    const listing = isInitiative ? "initiative" : "project"
    const reader = isInitiative ? "the organizer" : "the organization"

    const [skillInput, setSkillInput] = useState("");
    const sessionId = `project_${projectId}`
    const [applicationForm, setApplicationForm] = useState<ApplicationFields>(()=>{
        const defaults: ApplicationFields = {
            projectId: projectId,
            aboutMe: "",
            reason: "",
            mySkills: [],
            isAvailable: null,
            additionalInfo: "",
            phoneNumber: "",
            itemPledges: [],
            serviceIds: []
        }
        const data = sessionStorage.getItem(sessionId)
        // Merge over defaults so drafts saved before new fields were added still load correctly
        return data? { ...defaults, ...(JSON.parse(data) as Partial<ApplicationFields>) }: defaults
    });

    const [errors, setErrors] = useState<Partial<Omit<ApplicationFields, 'itemPledges' | 'serviceIds'>>>({})
    const [itemsError, setItemsError] = useState<string>()
    const [resources, setResources] = useState<InitiativeResources>()
    const [resourcesError, setResourcesError] = useState("")

    const {confirmAsk, ConfirmDialog} = useConfirmAsk({isOrg: false})
    const {alertMessage, AlertDialog} = useAlert({isOrg: false})
    const [isLoading, setIsLoading] = useState(false)
    const {API} = useAuthFetch("volunteer")
    
    const maxCharsByField: Record<keyof Omit<ApplicationFields, 'isAvailable'|'projectId'|'phoneNumber'|'itemPledges'|'serviceIds' >, number> = {
        aboutMe: 300,
        additionalInfo: 200,
        mySkills: 150,
        reason: 500
    } 

    useEffect(()=>{
        sessionStorage.setItem(sessionId, JSON.stringify(applicationForm))
    }, [applicationForm])

    // Initiatives list the items and services they need separately from the initiative itself
    useEffect(()=>{
        if(!isInitiative) return
        API().get(`/initiative/${projectId}/resources`)
            .then(({data})=>setResources({
                items: Array.isArray(data?.items) ? data.items : [],
                services: Array.isArray(data?.services) ? data.services : [],
                media: data?.media
            }))
            .catch(()=>setResourcesError("We couldn't load what this initiative needs. You can still apply with your time."))
    }, [API, isInitiative, projectId])
    /**
     * Helper to update form state with specific keys
     */
    const handleInputChange = (field: keyof ApplicationFields, value: string | boolean | string[]|null) => {
        setApplicationForm(prev => ({ ...prev, [field]: value }));
        setErrors({})
    };

    /**
     * Item pledges: volunteers can only pledge items the initiative asked for, up to what's still needed.
     * Only items actually received (fulfilled pledges) count towards the need, and the backend trims a larger
     * pledge to the remainder anyway, so the form caps it up front instead of changing it silently.
     */
    const stillNeeded = (need: InitiativeResource) => resourceProgress(need).remaining

    const toggleItemPledge = (need: InitiativeResource) => {
        const isSelected = applicationForm.itemPledges.some(item => item.resourceId === need.resourceId)
        if (!isSelected && stillNeeded(need) < 1) return
        setApplicationForm(prev => ({
            ...prev,
            itemPledges: isSelected
                ? prev.itemPledges.filter(item => item.resourceId !== need.resourceId)
                : [...prev.itemPledges, { resourceId: need.resourceId, resource: need.resource, quantity: 1 }]
        }))
        setItemsError(undefined)
    }

    const setItemQuantity = (need: InitiativeResource, quantity: number) => {
        setApplicationForm(prev => ({
            ...prev,
            itemPledges: prev.itemPledges.map(item =>
                item.resourceId === need.resourceId ? { ...item, quantity: Math.min(Math.max(quantity, 0), stillNeeded(need)) } : item)
        }))
        setItemsError(undefined)
    }

    const toggleService = (resourceId: string) => {
        setApplicationForm(prev => ({
            ...prev,
            serviceIds: prev.serviceIds.includes(resourceId)
                ? prev.serviceIds.filter(id => id !== resourceId)
                : [...prev.serviceIds, resourceId]
        }))
    }

    /**
     * Builds the initiative-only part of the payload. Pledges are re-checked against the initiative's
     * current resources so a stale saved draft can't send items it no longer needs.
     */
    const buildInitiativeContribution = () => {
        const itemNeeds = resources?.items ?? []
        const items = applicationForm.itemPledges.flatMap(pledge => {
            const need = itemNeeds.find(item => item.resourceId === pledge.resourceId)
            const quantity = need ? Math.min(pledge.quantity, stillNeeded(need)) : 0
            return need && quantity >= 1 ? [{ resource: need.resource, resourceId: need.resourceId, quantity }] : []
        })
        // Each volunteer counts as one person towards a service need
        const services = (resources?.services ?? [])
            .filter(service => applicationForm.serviceIds.includes(service.resourceId))
            .map(service => ({ resource: service.resource, resourceId: service.resourceId, quantity: 1 }))
        // Nothing specific offered (just their time): backend rule is "Regular", with no lists
        if (items.length === 0 && services.length === 0) return { applicationType: "Regular" }
        const givesTime = Boolean(applicationForm.isAvailable) || services.length > 0
        const applicationType = items.length === 0 ? "Time" : givesTime ? "Items_and_time" : "Items_Only"
        // Shapes checked against dev (26-27 Nov): types that include time must always send `services`, even empty,
        // or the API returns 500; `items` is only needed when there are some
        return {
            applicationType,
            ...(items.length ? { items } : {}),
            ...(applicationType === "Items_Only" ? {} : { services }),
        }
    }

    const validateForm = ():boolean=>{
        const newErrors: Partial<Omit<ApplicationFields, 'itemPledges' | 'serviceIds'>> = {}

        const missingQuantity = applicationForm.itemPledges.some(item => item.quantity < 1)
        setItemsError(missingQuantity ? "Enter how many of each selected item you can contribute" : undefined)

        const {aboutMe, isAvailable, reason, phoneNumber} = applicationForm
        if(!phoneNumber){
            newErrors.phoneNumber = `Please provide a phone number ${reader} can reach you on`
        }else if(!isValidPhoneNumber(phoneNumber)){
            newErrors.phoneNumber = `Phone number must be between ${PHONE_MIN_DIGITS} to ${PHONE_MAX_DIGITS} digits long`
        }
        if(!aboutMe){
            newErrors.aboutMe = `Tell ${reader} a little about yourself`
        }
        if(isAvailable == null){
            newErrors.isAvailable = true
        }
        if(!reason){
            newErrors.reason = "Please state your reason for applying"
        }

        setErrors(newErrors)

        return Object.keys(newErrors).length == 0 && !missingQuantity;
    }

    /**
     * Handle form submission with proper event typing
     */
    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        
        if(!validateForm())
            return
    
        const confirmed = await confirmAsk({
            question: `Are you sure you want to apply for this ${isInitiative ? "initiative" : "project"}?`,
            trueAnswer: "Submit",
            falseAnswer: "Cancel"
        });
        
        if (confirmed) {
            setIsLoading(true)
            try {
                // Allow-list the fields both endpoints accept, rather than sending local form state
                const { projectId, aboutMe, reason, mySkills, isAvailable, additionalInfo, phoneNumber } = applicationForm
                // Optional fields are left out when empty: the API returns 500 for "mySkills": [] (reported to the backend)
                const base = {
                    projectId, aboutMe, reason, isAvailable, phoneNumber,
                    ...(mySkills?.length ? { mySkills } : {}),
                    ...(additionalInfo?.trim() ? { additionalInfo } : {}),
                }
                if(isInitiative)
                    await API().post("/initiative/apply", { ...base, ...buildInitiativeContribution() });
                else
                    await API().post("/projects/apply", base);
                sessionStorage.removeItem(sessionId)
                await alertMessage("Your application has been submitted successfully")
                onCancel();
            } catch (err: unknown) {
                const response = (err as { response?: { status?: number; data?: { message?: unknown } } })?.response
                const status = response?.status
                const errMsg = response?.data?.message
                if(status == 400){
                    alertMessage(typeof errMsg == "string" ? errMsg : "Some of your details couldn't be accepted. Please review the form and try again.", { tone: "error" })
                }else if (status == 409){
                    alertMessage(`You've already applied to this ${listing}.`, { tone: "error" })
                }else
                    // Server or network failure: the form stays filled in, so they can simply retry
                    alertMessage("We couldn't submit your application because of a problem on our side. Your answers are still here, so please try again in a moment.", { tone: "error" })
                
            }finally{
                setIsLoading(false)
                
            }
        }
    };

    const handleCancel = async ()=>{
         const confirmed = await confirmAsk({
            question: `Are you sure you want to cancel your application for this ${listing}?`,
            trueAnswer: "Proceed",
            falseAnswer: "Cancel"
        });

        if(confirmed){
            onCancel()
        }
    }


    /**
   * Structured Skill Handlers
   */
    const addSkill = () => {
        const trimmed = skillInput.trim();
        if (trimmed && !applicationForm.mySkills.includes(trimmed)) {
        handleInputChange('mySkills', [...applicationForm.mySkills, trimmed]);
        setSkillInput("");
        }
    };

    const removeSkill = (indexToRemove: number) => {
        handleInputChange('mySkills', applicationForm.mySkills.filter((_, i) => i !== indexToRemove));
    };
    const textFields: FieldConfig[] = [
        { id: 'aboutMe', label: 'Tell us about yourself', placeholder: 'Share a brief background...', required: true },
        { id: 'reason', label: isInitiative ? 'Why do you want to join (or donate to) this initiative?' : `Why do you want to join this ${listing}?`, placeholder: isInitiative ? 'What motivates you to get involved?' : 'What motivates you to join?', required: true },
        { id: 'additionalInfo', label: 'Any additional information?', placeholder: 'Optional details...', required: false },
    ];

    return (
        <Dialog
            title={isInitiative ? "Initiative application" : "Project application"}
            description={`Applying to ${organization || `this ${listing}`}`}
            onClose={() => { if (!isLoading) void handleCancel() }}
        >
        {isLoading && <div role="status" className="absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-slate-900/60 text-sm font-semibold text-white"><LoadingEffect message='Submitting your application'/></div>}
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="space-y-5">

            {/* Phone Number */}
            <div className="space-y-1.5">
                <p className="text-red-500 text-sm mt-1">
                    {errors.phoneNumber}
                </p>
                <label htmlFor="phoneNumber" className="block text-sm font-bold text-gray-700">
                Phone Number <span className="text-red-700">*</span>
                </label>
                <input
                id="phoneNumber"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={applicationForm.phoneNumber}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleInputChange('phoneNumber', sanitizePhoneInput(e.target.value))}
                placeholder="e.g. 08012345678"
                aria-invalid={!!errors.phoneNumber}
                aria-describedby="phoneNumber-hint"
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200 text-sm text-gray-800 outline-none"
                />
                <p id="phoneNumber-hint" className="text-[11px] text-gray-400">
                    Shared with {reader} so they can contact you about this {listing}. Digits only, {PHONE_MIN_DIGITS}–{PHONE_MAX_DIGITS} digits.
                </p>
            </div>

            {/* First 2 text fields */}
            {textFields.splice(0, 2).map((field) => (
            <div key={field.id} className="space-y-1.5">
                <p className="text-red-500 text-sm mt-1">
                        {errors[field.id]}
                    </p>
                <label htmlFor={field.id} className="block text-sm font-bold text-gray-700">
                {field.label} {field.required &&<span className="text-red-700">*</span>}
                </label>
                <textarea
                id={field.id}
                rows={3}
                value={applicationForm[field.id]}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleInputChange(field.id, e.target.value)}
                maxLength={maxCharsByField[field.id]}
                placeholder={field.placeholder}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200 resize-none text-sm text-gray-800 outline-none"
                
                />
                <div className="flex justify-end">
                <span className={`text-[10px] font-medium ${applicationForm[field.id].length >= maxCharsByField[field.id] ? 'text-red-500' : 'text-gray-400'}`}>
                    {applicationForm[field.id].length} / {maxCharsByField[field.id]}
                </span>
                </div>
            </div>
            ))}

            {/* Structured Skills Section */}
            <div className="space-y-2">
            <label className="block text-sm font-bold text-gray-700">
                Relevant Skills
            </label>
            <div className="flex gap-2">
                <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="e.g. Project Management, UI Design..."
                className="flex-1 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all outline-none text-sm"
                />
                <button
                type="button"
                onClick={addSkill}
                className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors"
                >
                <LucidePlus size={20} />
                </button>
            </div>
            
            {/* Skill Chips */}
            <div className="flex flex-wrap gap-2 mt-2 min-h-[32px]">
                {applicationForm.mySkills.length === 0 && (
                <p className="text-xs text-gray-400 italic">No skills added yet. Press enter or click + to add.</p>
                )}
                {applicationForm.mySkills.map((skill, index) => (
                <span 
                    key={index} 
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full group"
                >
                    {skill}
                    <button
                    type="button"
                    onClick={() => removeSkill(index)}
                    className="hover:text-red-200 transition-colors"
                    >
                    <LucideX size={12} />
                    </button>
                </span>
                ))}
            </div>
            </div>

            {/* Initiative contributions (optional): services and items the initiative asked for */}
            {isInitiative && (
            <fieldset className="space-y-4 rounded-xl border border-gray-100 bg-slate-50/60 p-4">
            <legend className="px-1 text-sm font-bold text-gray-700">
                How else can you help? <span className="font-normal text-gray-400">(optional)</span>
            </legend>
            {resources?.media?.mediaUrl && (
                <video src={resources.media.mediaUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" aria-label="Initiative introduction video" />
            )}
            {resourcesError && <p className="text-xs text-amber-700">{resourcesError}</p>}
            {!resources && !resourcesError && <p className="text-xs text-gray-400">Loading what this initiative needs…</p>}

            {resources && (
                <div className="space-y-2">
                <p className="text-sm font-semibold text-gray-700">Skills and services</p>
                {resources.services.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">This initiative isn't asking for specific services.</p>
                ) : (
                    <ul className="flex flex-wrap gap-2">
                    {resources.services.map(service => {
                        const selected = applicationForm.serviceIds.includes(service.resourceId)
                        // Services count approved volunteers (delivered on the day, so no fulfilment step). Once enough are
                        // approved, no new offers; one already selected in a saved draft can still be removed
                        const filled = resourceProgress(service).complete
                        return (
                        <li key={service.resourceId}>
                            <button type="button" aria-pressed={selected} disabled={filled && !selected} onClick={() => toggleService(service.resourceId)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-blue-400'}`}>
                                {service.resource} <span className="font-normal opacity-75">· {filled ? "no longer needed" : `${resourceProgress(service).remaining} more needed`}</span>
                            </button>
                        </li>
                        )
                    })}
                    </ul>
                )}
                </div>
            )}

            {resources && (
                <div className="space-y-2">
                <p className="text-sm font-semibold text-gray-700">Items you can bring</p>
                {resources.items.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">This initiative isn't requesting any items.</p>
                ) : (
                <ul className="space-y-2">
                {resources.items.map((need) => {
                    const pledge = applicationForm.itemPledges.find(item => item.resourceId === need.resourceId)
                    const inputId = `pledge-${need.resourceId}`
                    const remaining = stillNeeded(need)
                    return (
                    <li key={need.resourceId} className={`rounded-xl border bg-white p-3 transition-colors ${pledge ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className={`flex min-w-0 flex-1 items-start gap-3 ${remaining < 1 && !pledge ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}>
                            <input type="checkbox" className="mt-1 accent-blue-600" checked={Boolean(pledge)} disabled={remaining < 1 && !pledge} onChange={() => toggleItemPledge(need)} />
                            <span className="min-w-0">
                            <span className="block text-sm font-semibold text-gray-800 break-words">{need.resource}</span>
                            <span className="block text-xs text-gray-500">{remaining < 1 ? "No longer needed: all received" : `${remaining.toLocaleString()} still needed`}</span>
                            <NeedProgress need={need} className="mt-1 !items-start" />
                            </span>
                        </label>
                        {pledge && (
                            <div className="flex items-center gap-1" role="group" aria-label={`Quantity of ${need.resource}`}>
                            <button type="button" aria-label="Decrease quantity" disabled={pledge.quantity <= 1}
                                onClick={() => setItemQuantity(need, pledge.quantity - 1)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40">
                                <LucideMinus size={14} />
                            </button>
                            <label htmlFor={inputId} className="sr-only">Quantity</label>
                            <input id={inputId} type="text" inputMode="numeric" value={pledge.quantity || ''}
                                onChange={(e) => setItemQuantity(need, parseQuantity(e.target.value, stillNeeded(need)))}
                                aria-invalid={Boolean(itemsError) && pledge.quantity < 1}
                                className="h-8 w-14 rounded-lg border border-gray-200 bg-white text-center text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
                            <button type="button" aria-label="Increase quantity" disabled={pledge.quantity >= stillNeeded(need)}
                                onClick={() => setItemQuantity(need, pledge.quantity + 1)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40">
                                <LucidePlus size={14} />
                            </button>
                            </div>
                        )}
                        </div>
                    </li>
                    )
                })}
                </ul>
                )}
                {/* A callout, not fine print: it changes how people answer the availability question below */}
                <div role="note" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-900">
                    <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-amber-600" />
                    <p><strong className="font-semibold">Note:</strong> The organizer reviews item pledges separately from your application, so they may accept your items even if your time isn't needed. Not available for the whole duration? Answer "No" below and your application will be sent as items only.</p>
                </div>
                </div>
            )}
            {itemsError && <p role="alert" className="text-red-500 text-sm">{itemsError}</p>}
            </fieldset>
            )}

            {/* Remaining text field */}
            {textFields.splice(2).map((field) => (
            <div key={field.id} className="space-y-1.5">
                <p className="text-red-500 text-sm mt-1">
                        {errors[field.id]}
                    </p>
                <label htmlFor={field.id} className="block text-sm font-bold text-gray-700">
                {field.label} {field.required &&<span className="text-red-700">*</span>}
                </label>
                <textarea
                id={field.id}
                rows={3}
                value={applicationForm[field.id]}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleInputChange(field.id, e.target.value)}
                maxLength={maxCharsByField[field.id]}
                placeholder={field.placeholder}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200 resize-none text-sm text-gray-800 outline-none"
                
                />
                <div className="flex justify-end">
                <span className={`text-[10px] font-medium ${applicationForm[field.id].length >= maxCharsByField[field.id] ? 'text-red-500' : 'text-gray-400'}`}>
                    {applicationForm[field.id].length} / {maxCharsByField[field.id]}
                </span>
                </div>
            </div>
            ))}

            {/* Availability Toggle */}
            <p className="text-red-500 text-sm mt-1">
                {errors?.isAvailable && "Please confirm your availability"}
            </p>
            <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100">
            <label className="block text-sm font-bold text-blue-900 mb-3 text-center">
                Are you available for the duration of the {listing}?
            </label>
            
            <div className="flex p-1 bg-gray-200/50 rounded-lg max-w-[240px] mx-auto">
                <button
                type="button"
                onClick={() => handleInputChange('isAvailable', true)}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${
                    applicationForm.isAvailable === true 
                    ? 'bg-white text-blue-600 shadow-sm' 
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                >
                Yes
                </button>
                <button
                type="button"
                onClick={() => handleInputChange('isAvailable', false)}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-all ${
                    applicationForm.isAvailable === false 
                    ? 'bg-white text-red-600 shadow-sm' 
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                >
                No
                </button>
            </div>
            </div>

        </DialogBody>
            {/* Form Actions: pinned to the bottom so Submit is always in reach */}
            <DialogFooter>
            <button
                type="button"
                onClick={handleCancel}
                className="flex-1 px-4 py-3 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 active:scale-95 transition-all"
            >
                Cancel
            </button>
            <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
            >
                <LucideSend size={16} />
                Submit Application
            </button>
            </DialogFooter>
        </form>
        <AlertDialog/>
        <ConfirmDialog/>
        </Dialog>
    );
};
