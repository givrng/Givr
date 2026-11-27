import { Building2, UserRound } from "lucide-react";
import { isIndividualLed } from "../interface/interfaces";

/**
 * Who created a listing: an individual (initiative) or an organization (project).
 * Colour and icon both carry the meaning, so it doesn't rely on colour alone.
 */
export const ListingTypeTag: React.FC<{ type?: string | null }> = ({ type }) => {
  if (!type) return null;
  return isIndividualLed(type) ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FE] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#155FC0] ring-1 ring-[#BFD6F8]" title="Created by a verified individual">
      <UserRound size={12} aria-hidden="true" /> Individual
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200" title="Created by an organization">
      <Building2 size={12} aria-hidden="true" /> Organization
    </span>
  );
};
