import { resourceProgress, type InitiativeResource } from "../interface/interfaces";

/**
 * "12 of 30 pledged" with a thin bar, for an initiative's item or service need.
 * `unit` words services as people ("1 of 4 people").
 */
export const NeedProgress: React.FC<{ need: Pick<InitiativeResource, "quantity" | "quantityDonated" | "resource">; unit?: "items" | "people"; className?: string }> = ({ need, unit = "items", className = "" }) => {
  const { needed, pledged, complete, percent } = resourceProgress(need);
  const label = unit === "people"
    ? `${pledged.toLocaleString()} of ${needed.toLocaleString()} ${needed === 1 ? "person" : "people"}`
    : `${pledged.toLocaleString()} of ${needed.toLocaleString()} pledged`;
  return (
    <span className={`flex min-w-[7.5rem] flex-col items-end gap-1 ${className}`}>
      <span className={`text-xs ${complete ? "font-semibold text-emerald-700" : "text-gray-500"}`}>{complete ? `Fully pledged · ${needed.toLocaleString()}` : label}</span>
      <span
        role="progressbar"
        aria-label={`${need.resource}: ${label}`}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={Math.min(pledged, needed)}
        className="block h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
      >
        <span className={`block h-full rounded-full ${complete ? "bg-emerald-500" : "bg-[#1A73E8]"}`} style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
};
