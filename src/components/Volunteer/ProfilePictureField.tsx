import { CheckCircle2 } from "lucide-react";
import { CloudinaryUpload } from "../CloudinaryWidget";

/**
 * The public profile picture on the individual verification form. It is NOT the passport photo:
 * POST /volunteer/profile/initiate/verification saves `profileUrl` as the profile picture, while the
 * passport photo goes only to `individualLogo`, which only the admin review sees.
 * Pre-filled with the current profile picture, so people who have one don't have to do anything.
 */
export const ProfilePictureField = ({ value, current, onChange, error, disabled }: {
  value: string;
  /** Their profile picture today, if any */
  current: string;
  onChange: (url: string) => void;
  error?: string;
  disabled?: boolean;
}) => (
  <div className="space-y-3">
    {!value ? (
      <CloudinaryUpload
        role="volunteer"
        purpose="AVATAR"
        buttonText="Upload a profile picture"
        max_size_MB={4}
        disabled={disabled}
        onUploadSuccess={onChange}
      />
    ) : (
      <div className="flex items-center gap-4">
        <img src={value} alt="Your profile picture" className="h-20 w-20 shrink-0 rounded-full border-2 border-blue-100 object-cover" />
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-green-600">
            <CheckCircle2 size={16} aria-hidden="true" />
            {value === current ? "Your current profile picture" : "New profile picture"}
          </p>
          <button type="button" onClick={() => onChange("")} disabled={disabled}
            className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
            Use a different photo
          </button>
        </div>
      </div>
    )}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
  </div>
);
