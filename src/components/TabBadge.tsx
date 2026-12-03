/**
 * Count bubble next to a tab name ("Applications 2"), for things waiting on the user.
 * Hidden at 0 or when the count is unknown. Screen readers hear ", 2 need your attention".
 */
export const TabBadge: React.FC<{ count?: number | null }> = ({ count }) => {
  if (!count || count < 1) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className="ml-1.5 inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-[#D93025] px-1.5 text-[11px] font-bold leading-none text-white tabular-nums"
      >
        {count > 99 ? "99+" : count}
      </span>
      <span className="sr-only">, {count} {count === 1 ? "needs" : "need"} your attention</span>
    </>
  );
};
