import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { ModalWrapper } from "../GenericModal";

export const useGenericModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<ReactNode>(null);
  const customOnCloseRef = useRef<(() => void) | null>(null);

  /**
   * Opens the modal with provided children and an optional custom close callback.
   * @param children - The React components to display inside the modal.
   * @param onCloseCallback - Optional logic to run when the modal is closed.
   */
  const openModal = useCallback((children: ReactNode, onCloseCallback?: () => void) => {
    setContent(children);
    customOnCloseRef.current = onCloseCallback || null;
    setIsOpen(true);
  }, []);

  /** Closes the modal and runs the close callback given to openModal */
  const closeModal = useCallback(() => {
    setIsOpen(false);
    setContent(null);
    const callback = customOnCloseRef.current;
    customOnCloseRef.current = null;
    callback?.();
  }, []);

  // Stable while open, so the page re-rendering (e.g. a live notification count) never resets the content
  const ModalComponent = useMemo(() => {
    const Component = () => (isOpen ? <ModalWrapper onClose={closeModal}>{content}</ModalWrapper> : null);
    return Component;
  }, [isOpen, content, closeModal]);

  return { openModal, ModalComponent, closeModal };
};
