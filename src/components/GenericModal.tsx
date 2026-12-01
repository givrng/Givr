import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { lockBodyScroll } from "./hooks/bodyScrollLock";

interface GenericModalProps {
  onClose: () => void;
  children: ReactNode;
}

/**
 * Pop-up for a single piece of content, such as a project opened from a shared link.
 * Phones: a sheet from the bottom. Larger screens: centred. Content taller than the screen scrolls inside it.
 */
export const ModalWrapper: React.FC<GenericModalProps> = ({ onClose, children }) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const unlock = lockBodyScroll();
    const onKeyDown = (event: KeyboardEvent) => {
      // Leave Escape to a dialog opened on top (e.g. the application form)
      if (event.key === "Escape" && !document.querySelector('[role="dialog"][aria-modal="true"]')) onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlock();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" onClick={onClose} />
      <div
        role="region"
        aria-label="Shared project"
        className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90dvh] sm:max-w-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 justify-end px-3 pt-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
};

