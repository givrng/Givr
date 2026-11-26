import { CreditCard, FileText } from "lucide-react";
import type { JSX } from "react";
import { ID_TYPES, type IdType } from "../interface/interfaces";

type IDCardInputProps = {
  value?: string;
  idType?: IdType;
  onTypeChange: (id: IdType) => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
  invalid?: boolean;
  describedBy?: string;
};

type IdOption = { label: string; placeholder: string; hint: string; icon: JSX.Element; inputMode: "numeric" | "text" };

// The backend (and its ID provider, QoreID) accepts only these two ID types
const ID_OPTIONS: Record<IdType, IdOption> = {
  NIN: {
    label: "NIN",
    placeholder: "11-digit National Identification Number",
    hint: "Use your 11-digit NIN, not the virtual NIN (vNIN) from the NIMC app.",
    icon: <FileText size={16} aria-hidden />,
    inputMode: "numeric",
  },
  DL: {
    label: "Driver's licence",
    placeholder: "Driver's licence number",
    hint: "Enter the licence number exactly as printed on your driver's licence.",
    icon: <CreditCard size={16} aria-hidden />,
    inputMode: "text",
  },
};

/** ID type toggle (NIN or driver's licence) plus the ID number input. Controlled by the parent. */
export const IDCardInput = ({ value, idType = "NIN", onTypeChange, onChange, disabled = false, invalid, describedBy }: IDCardInputProps) => {
  const selected = ID_OPTIONS[idType] ? idType : "NIN";
  const option = ID_OPTIONS[selected];

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span id="id-type-label" className="block text-base font-semibold text-gray-700">Identification Details</span>
        <div role="radiogroup" aria-labelledby="id-type-label" className="grid grid-cols-2 bg-gray-100 p-1 rounded-lg self-start">
          {ID_TYPES.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected === id}
              disabled={disabled}
              onClick={() => { if (id !== selected) onTypeChange(id); }}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ${
                selected === id ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
              } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {ID_OPTIONS[id].icon}
              {ID_OPTIONS[id].label}
            </button>
          ))}
        </div>
      </div>

      <input
        type="text"
        aria-label={option.placeholder}
        inputMode={option.inputMode}
        autoComplete="off"
        spellCheck={false}
        // No maxLength: it would cut a pasted "6318 4876 213" before the parent strips the spaces.
        // The parent's sanitiser enforces the length instead.
        value={value}
        onChange={onChange}
        placeholder={option.placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`w-full pl-4 pr-4 py-3 border rounded-lg transition duration-150 text-gray-800
          focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none
          ${disabled ? "bg-gray-50 cursor-not-allowed text-gray-400" : "bg-white"}`}
      />
      <p className="text-xs text-gray-500">{option.hint}</p>
    </div>
  );
};
