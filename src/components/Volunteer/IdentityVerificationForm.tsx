import { useEffect, useState } from "react";
import axios from "axios";
import { CreditCard, Info, Loader2 } from "lucide-react";
import { IdentityVerificationFields, type IdentityDetails, type IdentityDetailsErrors } from "../IdVerificationWidget";
import useAuthFetch from "../hooks/useAuthFetch";
import { useConfirmAsk } from "../hooks/useConfirm";
import { isTrustedCheckoutUrl, verificationCallbackUrl } from "../../utils/verification";
import { ID_TYPES, type ProfileProps } from "../../interface/interfaces";
import { usableImageUrl } from "../../utils/avatar";
import {
  EMPTY_DATE, checkDateOfBirth, isEducationLevel, isEmploymentLevel, isGender,
  type DateParts, type EducationLevel, type EmploymentLevel, type Gender,
} from "../../utils/verificationProfile";
import { DateOfBirthField, EducationField, EmploymentField, GenderField } from "./VerificationAboutYou";
import { ProfilePictureField } from "./ProfilePictureField";

type IdentityVerificationFormProps = {
  profile: ProfileProps;
  onClose: () => void;
};

/** Required by POST /volunteer/profile/initiate/verification since Dec 2026. GET /volunteer/profile doesn't return them */
type AboutYou = {
  dateOfBirth: DateParts;
  gender?: Gender;
  educationLevel?: EducationLevel;
  employmentLevel?: EmploymentLevel;
  /** The public profile picture (sent as profileUrl). Separate from the passport photo (photoUrl → individualLogo) */
  profilePhotoUrl: string;
};
type FormState = IdentityDetails & AboutYou;
type FormErrors = IdentityDetailsErrors & { consent?: string; dateOfBirth?: string; gender?: string; educationLevel?: string; employmentLevel?: string; profilePhotoUrl?: string };

const NAME_PATTERN = /^[A-Za-z][A-Za-z' -]{0,49}$/;
// Survives a refresh. The ID number and date of birth are left out: they're the sensitive part and quick to retype.
// v2: in v1 "photoUrl" could hold the profile picture; it now only ever holds the passport photo
const DRAFT_KEY = "individual_verification_draft_v2";
const isUploadedPhoto = (url: unknown): url is string => typeof url === "string" && url.startsWith("https://res.cloudinary.com/");

const validate = (form: FormState, consent: boolean): FormErrors => {
  const errors: FormErrors = {};
  const idNumber = form.idNumber?.trim() ?? "";
  if (!idNumber) errors.idNumber = "Enter your ID number.";
  else if (form.idType === "NIN" && !/^\d{11}$/.test(idNumber)) errors.idNumber = "Your NIN should be 11 digits.";
  else if (form.idType === "DL" && !/^[A-Z0-9-]{5,20}$/.test(idNumber)) errors.idNumber = "Enter your licence number exactly as it appears on your driver's licence.";
  if (!NAME_PATTERN.test(form.firstname?.trim() ?? "")) errors.firstname = "Enter your first name as it appears on your ID.";
  if (form.middleName?.trim() && !NAME_PATTERN.test(form.middleName.trim())) errors.middleName = "Use letters, spaces, hyphens or apostrophes only.";
  if (!NAME_PATTERN.test(form.lastname?.trim() ?? "")) errors.lastname = "Enter your last name as it appears on your ID.";
  const dateOfBirth = checkDateOfBirth(form.dateOfBirth);
  if ("error" in dateOfBirth) errors.dateOfBirth = dateOfBirth.error;
  if (!form.gender) errors.gender = "Choose your gender as shown on your ID.";
  if (!form.educationLevel) errors.educationLevel = "Choose your highest level of education.";
  if (!form.employmentLevel) errors.employmentLevel = "Choose your employment status.";
  if (!form.profilePhotoUrl) errors.profilePhotoUrl = "Add a profile picture.";
  if (!form.photoUrl) errors.photoUrl = "Add a clear passport photograph of yourself.";
  if (!consent) errors.consent = "Please confirm before continuing.";
  return errors;
};

const readDraft = (): Partial<FormState> => {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return {};
    const { idType, firstname, middleName, lastname, photoUrl, profilePhotoUrl, gender, educationLevel, employmentLevel } = JSON.parse(raw) as Partial<FormState>;
    // Drop anything unexpected, including ID types the backend no longer accepts
    return {
      ...(idType && (ID_TYPES as readonly string[]).includes(idType) ? { idType } : {}),
      ...(typeof firstname === "string" ? { firstname } : {}),
      ...(typeof middleName === "string" ? { middleName } : {}),
      ...(typeof lastname === "string" ? { lastname } : {}),
      ...(isUploadedPhoto(photoUrl) ? { photoUrl } : {}),
      ...(isUploadedPhoto(profilePhotoUrl) ? { profilePhotoUrl } : {}),
      ...(isGender(gender) ? { gender } : {}),
      ...(isEducationLevel(educationLevel) ? { educationLevel } : {}),
      ...(isEmploymentLevel(employmentLevel) ? { employmentLevel } : {}),
    };
  } catch {
    return {};
  }
};

/**
 * Individual identity verification, shown on the profile like the organization verification form.
 * Submitting starts a Paystack checkout (POST /volunteer/profile/initiate/verification) and redirects to it.
 */
export const IdentityVerificationForm = ({ profile, onClose }: IdentityVerificationFormProps) => {
  const { API } = useAuthFetch("volunteer");
  const { confirmAsk, ConfirmDialog } = useConfirmAsk({ isOrg: false });

  // Their current profile picture, if it's a real photo we can load. Sent back unchanged unless they pick
  // another, because the backend saves profileUrl as the profile picture on every verification
  const currentPhoto = usableImageUrl(profile.profileUrl) ?? "";
  const [form, setForm] = useState<FormState>(() => ({
    idType: "NIN",
    idNumber: "",
    // Pre-filled from the profile; the user confirms they match their ID
    firstname: profile.firstname ?? "",
    middleName: profile.middleName ?? "",
    lastname: profile.lastname ?? "",
    // The passport photo is never pre-filled: it's for the admin review only
    photoUrl: "",
    profilePhotoUrl: currentPhoto,
    dateOfBirth: EMPTY_DATE,
    ...readDraft(),
  }));
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const { idNumber: _id, dateOfBirth: _dob, ...draft } = form;
    void _id; void _dob;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage unavailable */ }
  }, [form]);

  const handleChange = (patch: Partial<FormState>) => {
    const next = { ...patch };
    setForm((current) => ({ ...current, ...next }));
    setErrors((current) => {
      const cleared = { ...current };
      (Object.keys(next) as (keyof FormErrors)[]).forEach((key) => { delete cleared[key]; });
      return cleared;
    });
    setSubmitError("");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(form, consent);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      // Take people to the first problem rather than leaving them to scroll for it
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    const dateOfBirth = checkDateOfBirth(form.dateOfBirth);
    if (!("iso" in dateOfBirth)) return;

    const confirmed = await confirmAsk({
      question: "You'll be taken to Paystack to pay the one-time Individual Access & Verification Fee. Continue?",
      trueAnswer: "Continue to payment",
      falseAnswer: "Cancel",
    });
    if (!confirmed) return;

    setIsSubmitting(true);
    setSubmitError("");
    try {
      const { data } = await API().post("/profile/initiate/verification", {
        idType: form.idType,
        idNumber: form.idNumber?.trim(),
        firstname: form.firstname?.trim(),
        middleName: form.middleName?.trim() || undefined,
        lastname: form.lastname?.trim(),
        dateOfBirth: dateOfBirth.iso,
        gender: form.gender,
        educationLevel: form.educationLevel,
        employmentLevel: form.employmentLevel,
        // Two different photos. profileUrl is saved as the public profile picture straight away;
        // individualLogo is the passport photo, seen only in the admin verification review
        profileUrl: form.profilePhotoUrl,
        individualLogo: form.photoUrl,
        // Required: Paystack returns the person here after paying
        callbackUrl: verificationCallbackUrl("volunteer"),
      });
      if (!isTrustedCheckoutUrl(data?.checkoutUrl)) throw new Error("untrusted checkout url");
      try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
      window.location.assign(data.checkoutUrl);
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const data = axios.isAxiosError(error) ? (error.response?.data as { message?: unknown; checkoutUrl?: unknown } | undefined) : undefined;

      // 409: a verification (and its Paystack checkout) was already started for this account
      if (status === 409) {
        // Resume the existing checkout if the backend hands it back, rather than leaving the user stuck
        if (isTrustedCheckoutUrl(data?.checkoutUrl)) {
          window.location.assign(data.checkoutUrl);
          return;
        }
        setSubmitError(
          "You've already started a verification. If you've just paid, your status will update within a few minutes, so refresh your profile. If you didn't finish paying, contact Givr support to restart it."
        );
        setIsSubmitting(false);
        return;
      }

      setSubmitError(typeof data?.message === "string" ? data.message : "We couldn't start your verification. Check your details and try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl w-full p-6">
      <ConfirmDialog />
      <h3 className="text-lg font-semibold mb-1">Verify your identity</h3>
      <p className="mb-4 max-w-3xl text-sm leading-6 text-gray-500">
        Verification is required to create and participate in individual-led initiatives. People can feel confident knowing there's a verified, accountable person behind each initiative.
        After you submit, you'll pay the one-time Individual Access & Verification Fee on Paystack and we'll review your details. It doesn't cover the Initiative Activation Fee, which applies when you publish initiatives after your first free one.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-y-4">
        <IdentityVerificationFields
          uploaderRole="volunteer"
          showMiddleName
          personalExtra={<>
            <DateOfBirthField value={form.dateOfBirth} onChange={(dateOfBirth) => handleChange({ dateOfBirth })} error={errors.dateOfBirth} disabled={isSubmitting} />
            <GenderField value={form.gender} onChange={(gender) => handleChange({ gender })} error={errors.gender} disabled={isSubmitting} />
          </>}
          extraSections={[{
            title: "About you",
            hint: "Saved to your account once you're verified. It isn't shown on your public profile.",
            content: (
              <div className="grid gap-4 md:grid-cols-2">
                <EducationField value={form.educationLevel} onChange={(educationLevel) => handleChange({ educationLevel })} error={errors.educationLevel} disabled={isSubmitting} />
                <EmploymentField value={form.employmentLevel} onChange={(employmentLevel) => handleChange({ employmentLevel })} error={errors.employmentLevel} disabled={isSubmitting} />
              </div>
            ),
          }, {
            title: "Profile picture",
            hint: "Shown on your Givr profile. This is separate from your passport photograph below.",
            content: (
              <ProfilePictureField value={form.profilePhotoUrl} current={currentPhoto} onChange={(profilePhotoUrl) => handleChange({ profilePhotoUrl })}
                error={errors.profilePhotoUrl} disabled={isSubmitting} />
            ),
          }]}
          photoTitle="Passport photograph"
          photoPurpose="ID_PHOTO"
          photoButtonText="Upload a passport photograph"
          photoHint="A clear passport photograph of you. Only the Givr team reviewing your verification sees it. It's never shown on your profile or initiatives."
          photoBadge="Uploaded"
          footerNote="Secure encryption. Your ID number is only used to verify your identity."
          disabled={isSubmitting}
          value={form}
          onChange={handleChange}
          errors={errors}
        />

        <label className="flex items-start gap-3 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
          <input type="checkbox" className="mt-0.5 accent-blue-600" checked={consent} disabled={isSubmitting}
            onChange={(e) => { setConsent(e.target.checked); setErrors((current) => ({ ...current, consent: undefined })); }} />
          <span>I confirm these details are mine and accurate, and I consent to Givr checking them with an identity verification provider.</span>
        </label>
        {errors.consent && <p role="alert" className="-mt-2 text-sm text-red-600">{errors.consent}</p>}

        {/* The backend only moves the status to PENDING once Paystack confirms the payment */}
        <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
          <Info size={14} className="mt-0.5 shrink-0" />
          Already paid? Your status changes to "In review" once Paystack confirms your payment, which can take a few minutes. Refresh your profile before paying again.
        </p>

        {submitError && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</p>}

        <div className="flex justify-end gap-x-2 pt-2">
          <button type="button" onClick={onClose} disabled={isSubmitting}
            className="px-6 py-3 font-semibold rounded-lg transition duration-200 whitespace-nowrap bg-white text-gray-700 border border-gray-300 hover:bg-gray-100 shadow-md disabled:opacity-60">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-3 font-semibold rounded-lg transition duration-200 whitespace-nowrap bg-[#1877F2] text-white hover:bg-[#156cd4] shadow-md disabled:opacity-60">
            {isSubmitting ? <><Loader2 size={16} className="animate-spin" /> Redirecting to payment…</> : <><CreditCard size={16} /> Continue to payment</>}
          </button>
        </div>
      </form>
    </div>
  );
};
