import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { GenericHeader } from "../Volunteer/landingHeader";
import { SiteFooter } from "./SiteFooter";

/** Header + footer for public pages; starts each page at the top and names the browser tab */
export function PublicLayout({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

  useEffect(() => {
    document.title = `${title} | Givr`;
    return () => { document.title = "Givr"; };
  }, [title]);

  // A link from the footer would otherwise open this page scrolled to the bottom
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Shared links to a section (/terms#8-fees-and-payments) land on it. #contact and #help
  // open a popup instead (SiteFooter), and removing the hash on close must not move the page.
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (!id || id === "contact" || id === "help") return;
    const jump = () => document.getElementById(id)?.scrollIntoView();
    jump();
    // On a fresh load the web font arrives after this and rewraps the text above, pushing the
    // section ~250px down, so jump again once fonts are ready (no-op if they already were)
    let cancelled = false;
    if (document.fonts && document.fonts.status !== "loaded") {
      document.fonts.ready.then(() => { if (!cancelled) requestAnimationFrame(jump); });
    }
    return () => { cancelled = true; };
  }, [hash]);

  return (
    <div className="min-h-screen font-[Inter] antialiased">
      <div className="print:hidden">
        <GenericHeader onToSignIn={() => navigate("/signin")} onToSignUp={() => navigate("/signup")} />
      </div>
      <main className="mt-15 print:mt-0">{children}</main>
      <SiteFooter />
    </div>
  );
}
