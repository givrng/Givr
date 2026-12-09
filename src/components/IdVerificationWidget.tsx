import { CheckCircle2, ShieldCheck, X } from "lucide-react";
import React, { useEffect, useId } from "react";
import { CloudinaryUpload } from "./CloudinaryWidget";
import { ID_TYPES, type IdType, type OrganizationProps } from "../interface/interfaces";
import { IDCardInput } from "./IDCardInput";
import type { MediaPurpose, UploaderRole } from "./hooks/useMediaUpload";

/** The identity details both organizations (contact person) and individuals verify with */
export type IdentityDetails = {
  idType?: IdType;
  idNumber?: string;
  firstname?: string;
  middleName?: string;
  lastname?: string;
  photoUrl?: string;
};

export type IdentityDetailsErrors = Partial<Record<keyof IdentityDetails, string>>;

type IdentityVerificationFieldsProps = {
  value: IdentityDetails;
  onChange: (patch: Partial<IdentityDetails>) => void;
  /** Which account signs the photo upload */
  uploaderRole: UploaderRole;
  disabled?: boolean;
  /** Organizations may skip the contact person's ID; individuals may not */
  idOptional?: boolean;
  /** Show the photo as optional. The parent's validation decides whether it's actually required */
  photoOptional?: boolean;
  /** Why we want the photo, shown under its heading */
  photoHint?: string;
  photoTitle?: string;
  photoButtonText?: string;
  /** Which upload signature the photo uses */
  photoPurpose?: MediaPurpose;
  /** Label on a photo that's already there, e.g. one pre-filled from the profile */
  photoBadge?: string;
  showMiddleName?: boolean;
  footerNote?: string;
  /** Extra fields under the name inputs (individuals: date of birth, gender) */
  personalExtra?: React.ReactNode;
  /** Whole sections between the name and the photo (individuals: education, employment). Each counts as one step */
  extraSections?: { title: string; hint?: string; content: React.ReactNode }[];
  errors?: IdentityDetailsErrors;
};

const inputClassName = `w-full pl-4 pr-4 py-3 border rounded-lg transition duration-150 text-gray-800
  focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:bg-gray-50 disabled:text-gray-400`;

const FieldError = ({ id, message }: { id?: string; message?: string }) =>
  message ? <p id={id} role="alert" className="text-sm text-red-600">{message}</p> : null;

/**
 * The verification sections shared by organizations and individuals:
 * 1. ID details, 2. the person's name, 3. a photo of them.
 * Stateless: the parent owns the values, so each flow keeps its own payload shape.
 */
export const IdentityVerificationFields = ({
  value,
  onChange,
  uploaderRole,
  disabled = false,
  idOptional = false,
  photoOptional = false,
  photoHint = "Please provide a clear passport photograph for verification",
  photoTitle = "User Image Capture",
  photoButtonText = "Upload a passport photograph",
  photoPurpose = "ID_PHOTO",
  photoBadge = "Uploaded Successfully",
  showMiddleName = false,
  footerNote = "Secure encryption. Your data is only used for verification.",
  personalExtra,
  extraSections = [],
  errors = {},
}: IdentityVerificationFieldsProps) => {
  const errorIdPrefix = useId();

  // NINs are exactly 11 digits; licence numbers are letters and digits, compared case-insensitively
  const handleIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    onChange({
      idNumber: value.idType === "DL"
        ? raw.replace(/[^A-Za-z0-9-]/g, "").slice(0, 20).toUpperCase()
        : raw.replace(/\D/g, "").slice(0, 11),
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      <div className="p-6 space-y-6">
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-gray-900">
            1. Select & Enter ID Details{" "}
            {idOptional ? <span className="text-red-500">(optional)</span> : <span className="text-red-500">*</span>}
          </h3>
          <p className="text-sm text-gray-500">Please provide valid identification details</p>
          <IDCardInput
            onChange={handleIdChange}
            onTypeChange={(idType) => onChange({ idType, idNumber: "" })}
            disabled={disabled}
            idType={value.idType}
            value={value.idNumber ?? ""}
            invalid={Boolean(errors.idNumber)}
            describedBy={errors.idNumber ? `${errorIdPrefix}-id` : undefined}
          />
          <FieldError id={`${errorIdPrefix}-id`} message={errors.idNumber} />
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-900">2. User information<span className="text-red-500">*</span></h3>
          <p className="text-sm text-gray-500">Enter your name exactly as it appears on your ID</p>
          <div className={`grid gap-2 ${showMiddleName ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
            <div className="space-y-1">
              <input type="text" aria-label="First name" autoComplete="given-name" maxLength={50} disabled={disabled}
                className={inputClassName} placeholder="Firstname" value={value.firstname ?? ""}
                aria-invalid={Boolean(errors.firstname)} aria-describedby={errors.firstname ? `${errorIdPrefix}-firstname` : undefined}
                onChange={(e) => onChange({ firstname: e.target.value })} />
              <FieldError id={`${errorIdPrefix}-firstname`} message={errors.firstname} />
            </div>
            {showMiddleName && (
              <div className="space-y-1">
                <input type="text" aria-label="Middle name (optional)" autoComplete="additional-name" maxLength={50} disabled={disabled}
                  className={inputClassName} placeholder="Middle name (optional)" value={value.middleName ?? ""}
                  aria-invalid={Boolean(errors.middleName)} aria-describedby={errors.middleName ? `${errorIdPrefix}-middle` : undefined}
                  onChange={(e) => onChange({ middleName: e.target.value })} />
                <FieldError id={`${errorIdPrefix}-middle`} message={errors.middleName} />
              </div>
            )}
            <div className="space-y-1">
              <input type="text" aria-label="Last name" autoComplete="family-name" maxLength={50} disabled={disabled}
                className={inputClassName} placeholder="Lastname" value={value.lastname ?? ""}
                aria-invalid={Boolean(errors.lastname)} aria-describedby={errors.lastname ? `${errorIdPrefix}-lastname` : undefined}
                onChange={(e) => onChange({ lastname: e.target.value })} />
              <FieldError id={`${errorIdPrefix}-lastname`} message={errors.lastname} />
            </div>
          </div>
          {personalExtra && <div className="space-y-5 pt-2">{personalExtra}</div>}
        </div>

        {extraSections.map((section, index) => (
          <div key={section.title} className="space-y-4">
            <h3 className="text-lg font-bold text-gray-900">{index + 3}. {section.title}<span className="text-red-500">*</span></h3>
            {section.hint && <p className="text-sm text-gray-500">{section.hint}</p>}
            {section.content}
          </div>
        ))}

        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-900">
            {extraSections.length + 3}. {photoTitle}{" "}
            {photoOptional ? <span className="text-red-500">(optional)</span> : <span className="text-red-500">*</span>}
          </h3>
          <p className="text-sm text-gray-500">{photoHint}</p>

          {!value.photoUrl ? (
            <CloudinaryUpload
              role={uploaderRole}
              purpose={photoPurpose}
              buttonText={photoButtonText}
              max_size_MB={4}
              disabled={disabled}
              onUploadSuccess={(url) => onChange({ photoUrl: url })}
            />
          ) : (
            <div className="relative group rounded-xl overflow-hidden border-2 border-blue-100 bg-gray-50">
              <img
                src={value.photoUrl}
                alt="Your verification photo"
                className="w-full h-48 object-cover transition-transform duration-500 group-hover:scale-105"
              />
              {/* Shown on hover, and on keyboard focus so it's reachable without a mouse */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onChange({ photoUrl: "" })}
                  disabled={disabled}
                  className="bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-colors shadow-lg"
                  title="Remove image"
                  aria-label="Remove photo"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-green-600 shadow-sm border border-green-100">
                <CheckCircle2 size={14} />
                {photoBadge}
              </div>
            </div>
          )}
          {/* The overlay above needs hover, which phones don't have */}
          {value.photoUrl && (
            <button type="button" onClick={() => onChange({ photoUrl: "" })} disabled={disabled}
              className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
              Use a different photo
            </button>
          )}
          <FieldError message={errors.photoUrl} />
        </div>
      </div>

      <div className="bg-gray-50 px-6 py-4 border-t border-gray-100">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <ShieldCheck size={14} />
          <span>{footerNote}</span>
        </div>
      </div>
    </div>
  );
};

type IdentityVerificationWidgetProps = {
  formData: OrganizationProps;
  setForm: React.Dispatch<React.SetStateAction<OrganizationProps>>;
  disabled: boolean;
};

/** Organization contact-person verification: maps the shared fields onto OrganizationProps */
export const IdentityVerificationWidget = ({ formData, setForm, disabled = false }: IdentityVerificationWidgetProps) => {
  // Default the ID type when the form opens, keeping a valid saved choice (older drafts may hold retired types)
  useEffect(() => {
    setForm(prev => {
      const current = prev.contactVerification?.idType;
      const idType: IdType = current && (ID_TYPES as readonly string[]).includes(current) ? current : "NIN";
      return { ...prev, contactVerification: { ...prev.contactVerification, idType } };
    });
  }, [setForm]);

  const handleChange = (patch: Partial<IdentityDetails>) => {
    setForm(prev => ({
      ...prev,
      ...("firstname" in patch ? { contactFirstname: patch.firstname } : {}),
      ...("lastname" in patch ? { contactLastname: patch.lastname } : {}),
      contactVerification: {
        ...prev.contactVerification,
        ...("idType" in patch ? { idType: patch.idType } : {}),
        ...("idNumber" in patch ? { idNumber: patch.idNumber } : {}),
        ...("photoUrl" in patch ? { usrImgUrl: patch.photoUrl } : {}),
      },
    }));
  };

  return (
    <IdentityVerificationFields
      uploaderRole="organization"
      idOptional
      disabled={disabled}
      value={{
        idType: formData.contactVerification?.idType,
        idNumber: formData.contactVerification?.idNumber,
        firstname: formData.contactFirstname,
        lastname: formData.contactLastname,
        photoUrl: formData.contactVerification?.usrImgUrl,
      }}
      onChange={handleChange}
    />
  );
};
