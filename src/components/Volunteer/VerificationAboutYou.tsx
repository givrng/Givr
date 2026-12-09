import { useId } from "react";
import {
  EDUCATION_LEVELS, EMPLOYMENT_LEVELS, GENDERS, MONTHS,
  type DateParts, type EducationLevel, type EmploymentLevel, type Gender,
} from "../../utils/verificationProfile";

const controlClassName = `w-full px-4 py-3 border rounded-lg transition duration-150 text-gray-800 bg-white
  focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:bg-gray-50 disabled:text-gray-400`;
const invalidClassName = "border-red-500";
// Narrower padding: three boxes share one row on a phone
const dateControlClassName = controlClassName.replace("px-4", "px-2");

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? <p id={id} role="alert" className="text-sm text-red-600">{message}</p> : null;

const Required = () => <span className="text-red-500" aria-hidden="true">*</span>;

/** Day / month / year as separate fields (GOV.UK pattern for dates people know): faster than scrolling a date picker back decades */
export const DateOfBirthField = ({ value, onChange, error, disabled }: {
  value: DateParts;
  onChange: (next: DateParts) => void;
  error?: string;
  disabled?: boolean;
}) => {
  const id = useId();
  const errorId = `${id}-error`;
  const invalid = error ? invalidClassName : "border-gray-300";
  return (
    <fieldset className="space-y-2" aria-describedby={`${id}-hint${error ? ` ${errorId}` : ""}`}>
      <legend className="text-sm font-semibold text-gray-800">Date of birth <Required /></legend>
      <p id={`${id}-hint`} className="text-sm text-gray-500">As shown on your ID. For example, 12 April 1995.</p>
      <div className="grid max-w-sm grid-cols-[3.75rem_minmax(0,1fr)_5.25rem] gap-2">
        <div className="space-y-1">
          <label htmlFor={`${id}-day`} className="block text-xs font-medium text-gray-600">Day</label>
          <input id={`${id}-day`} type="text" inputMode="numeric" autoComplete="bday-day" maxLength={2} placeholder="DD"
            disabled={disabled} aria-invalid={Boolean(error)} className={`${dateControlClassName} ${invalid} text-center`}
            value={value.day} onChange={(e) => onChange({ ...value, day: e.target.value.replace(/\D/g, "") })} />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-month`} className="block text-xs font-medium text-gray-600">Month</label>
          <select id={`${id}-month`} autoComplete="bday-month" disabled={disabled} aria-invalid={Boolean(error)}
            className={`${dateControlClassName} ${invalid} ${value.month ? "" : "text-gray-400"}`}
            value={value.month} onChange={(e) => onChange({ ...value, month: e.target.value })}>
            <option value="">Month</option>
            {/* Short names so the month fits beside day and year on a phone */}
            {MONTHS.map((name, index) => <option key={name} value={String(index + 1)} aria-label={name} className="text-gray-800">{name.slice(0, 3)}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-year`} className="block text-xs font-medium text-gray-600">Year</label>
          <input id={`${id}-year`} type="text" inputMode="numeric" autoComplete="bday-year" maxLength={4} placeholder="YYYY"
            disabled={disabled} aria-invalid={Boolean(error)} className={`${dateControlClassName} ${invalid} text-center`}
            value={value.year} onChange={(e) => onChange({ ...value, year: e.target.value.replace(/\D/g, "") })} />
        </div>
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
};

/** Two options, so radio buttons: both choices visible at once, one tap */
export const GenderField = ({ value, onChange, error, disabled }: {
  value?: Gender;
  onChange: (next: Gender) => void;
  error?: string;
  disabled?: boolean;
}) => {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <fieldset className="space-y-2" aria-describedby={`${id}-hint${error ? ` ${errorId}` : ""}`}>
      <legend className="text-sm font-semibold text-gray-800">Gender <Required /></legend>
      <p id={`${id}-hint`} className="text-sm text-gray-500">As shown on your ID.</p>
      <div className="grid grid-cols-2 gap-2">
        {GENDERS.map((gender) => (
          <label key={gender}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium transition
              ${value === gender ? "border-blue-500 bg-blue-50 text-blue-900" : error ? "border-red-500 text-gray-700" : "border-gray-300 text-gray-700 hover:bg-gray-50"}
              ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
            <input type="radio" name={`${id}-gender`} value={gender} checked={value === gender} disabled={disabled}
              onChange={() => onChange(gender)} className="accent-blue-600" />
            {gender}
          </label>
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
};

const SelectField = <T extends string>({ label, value, options, onChange, error, disabled, placeholder }: {
  label: string;
  value?: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  error?: string;
  disabled?: boolean;
  placeholder: string;
}) => {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-gray-800">{label} <Required /></label>
      <select id={id} disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClassName} ${error ? invalidClassName : "border-gray-300"} ${value ? "" : "text-gray-400"}`}
        value={value ?? ""} onChange={(e) => onChange(e.target.value as T)}>
        <option value="" disabled>{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value} className="text-gray-800">{option.label}</option>)}
      </select>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
};

export const EducationField = (props: { value?: EducationLevel; onChange: (next: EducationLevel) => void; error?: string; disabled?: boolean }) => (
  <SelectField label="Highest level of education" placeholder="Choose your highest level" options={EDUCATION_LEVELS} {...props} />
);

export const EmploymentField = (props: { value?: EmploymentLevel; onChange: (next: EmploymentLevel) => void; error?: string; disabled?: boolean }) => (
  <SelectField label="Employment status" placeholder="Choose your current status" options={EMPLOYMENT_LEVELS} {...props} />
);
