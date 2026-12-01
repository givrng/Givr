// Counted body scroll lock: overlays can stack (a project pop-up, then the application form on top), and the
// page must stay locked until the last one closes. Returns the unlock function.
let locks = 0;
let previous = { overflow: "", paddingRight: "" };

export function lockBodyScroll(): () => void {
  const body = document.body;
  if (locks === 0) {
    previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    // Keep the layout from jumping when the scrollbar disappears
    const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollBarWidth > 0) body.style.paddingRight = `${scrollBarWidth}px`;
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) {
      body.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
    }
  };
}
