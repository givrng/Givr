import { resourceProgress, type InitiativeResource } from "../interface/interfaces";

/**
 * Progress for an initiative's need, with a thin bar. quantityDonated means different things:
 *  - items: fulfilled pledges only (actually received), so "12 of 30 received"
 *  - services (unit="people"): approved volunteers, since a service is only delivered on the day,
 *    so "2 of 4 spots filled"
 */
export const NeedProgress: React.FC<{ need: Pick<InitiativeResource, "quantity" | "quantityDonated" | "resource">; unit?: "items" | "people"; className?: string }> = ({ need, unit = "items", className = "" }) => {
  const { needed, received, complete, percent } = resourceProgress(need);
  const label = unit === "people"
    ? `${received.toLocaleString()} of ${needed.toLocaleString()} ${needed === 1 ? "spot" : "spots"} filled`
    : `${received.toLocaleString()} of ${needed.toLocaleString()} received`;
  return (
    <span className={`flex min-w-[7.5rem] flex-col items-end gap-1 ${className}`}>
      <span className={`text-xs ${complete ? "font-semibold text-emerald-700" : "text-gray-500"}`}>{complete ? (unit === "people" ? `All ${needed.toLocaleString()} ${needed === 1 ? "spot" : "spots"} filled` : `All ${needed.toLocaleString()} received`) : label}</span>
      <span
        role="progressbar"
        aria-label={`${need.resource}: ${label}`}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={Math.min(received, needed)}
        className="block h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
      >
        <span className={`block h-full rounded-full ${complete ? "bg-emerald-500" : "bg-[#1A73E8]"}`} style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
};
