import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { lockBodyScroll } from "./hooks/bodyScrollLock";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type DialogProps = {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Width on tablets and desktops. Phones always get the full screen. */
  size?: "md" | "lg";
  /** Long forms keep this off, so a stray tap outside doesn't close them */
  closeOnBackdrop?: boolean;
};

/**
 * Accessible modal dialog for forms and long content.
 * - Rendered in a portal on <body>, so it is never clipped by a card's overflow or stacking.
 * - Phones: a full-screen sheet. Larger screens: centred, at most 90% of the screen height.
 * - Header and footer stay put; only the body (DialogBody) scrolls.
 * - Escape and the close button call onClose; focus moves in on open and back on close; the page behind is locked.
 */
export function Dialog({ title, description, onClose, children, size = "lg", closeOnBackdrop = false }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const unlock = lockBodyScroll();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Focus the first field rather than the close button, so people can start typing straight away
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("input, textarea, select") ?? panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel;
    first?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (!panelRef.current) return;
      // A confirm or alert opened from inside the dialog handles its own keys
      const nested = document.querySelector('[data-dialog-layer="nested"]');
      if (event.key === "Escape" && !nested) {
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key === "Tab" && !nested) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (items.length === 0) return;
        const [firstItem, lastItem] = [items[0], items[items.length - 1]];
        if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
        else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlock();
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  const width = size === "md" ? "sm:max-w-lg" : "sm:max-w-2xl";

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`relative flex h-[100dvh] w-full flex-col bg-white shadow-2xl outline-none sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl ${width}`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 bg-slate-50 px-5 py-4 sm:rounded-t-2xl sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold leading-tight text-gray-900">{title}</h2>
            {description && <p id={descriptionId} className="mt-0.5 truncate text-xs text-gray-500 sm:text-sm">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** The scrolling part of a Dialog */
export const DialogBody: React.FC<{ children: ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6 ${className}`}>{children}</div>
);

/** Actions pinned to the bottom of a Dialog; keeps clear of the home indicator on phones */
export const DialogFooter: React.FC<{ children: ReactNode }> = ({ children }) => (
  <div className="flex shrink-0 items-center gap-3 border-t border-gray-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-b-2xl sm:px-6 sm:py-4">
    {children}
  </div>
);
