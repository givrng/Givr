import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SupportDialog, type SupportView } from "./SupportDialog";
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL, supportMailto } from "../../utils/contact";

const linkClass = "text-sm text-gray-400 transition hover:text-[#1877F2]";

/** givr.ng/#contact and givr.ng/#help open the popups, so they can be shared or linked from an email */
const viewFromHash = (hash: string): SupportView | null => (hash === "#contact" ? "contact" : hash === "#help" ? "help" : null);

/** The public site's footer: landing, About, Terms and Privacy */
export function SiteFooter() {
  const location = useLocation();
  const navigate = useNavigate();
  const [support, setSupport] = useState<SupportView | null>(() => viewFromHash(location.hash));

  useEffect(() => {
    const fromHash = viewFromHash(location.hash);
    if (fromHash) setSupport(fromHash);
  }, [location.hash]);

  const close = () => {
    setSupport(null);
    if (viewFromHash(location.hash)) navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  };

  return (
    <footer className="bg-[#1C212A] pt-8 pb-8 text-white print:hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <hr className="my-8 border-gray-400" />
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 pb-10 md:grid-cols-5">
          <div className="col-span-2">
            <h4 className="mb-4 text-lg font-bold text-white">Givr</h4>
            <p className="max-w-xs text-sm leading-relaxed text-gray-400">
              Making volunteering in Nigeria trusted, transparent, and rewarding.
            </p>
            <ul className="mt-5 space-y-2">
              <li><a href={supportMailto()} className={linkClass}>{SUPPORT_EMAIL}</a></li>
              <li><a href={SUPPORT_PHONE_TEL} className={linkClass}>{SUPPORT_PHONE_DISPLAY}</a></li>
            </ul>
          </div>

          <nav aria-label="Platform">
            <h4 className="mb-4 text-lg font-bold text-white">Platform</h4>
            <ul className="space-y-3">
              <li><Link to="/opportunities" className={linkClass}>Opportunities</Link></li>
              <li><Link to="/organizations" className={linkClass}>Organizations</Link></li>
            </ul>
          </nav>

          <nav aria-label="Company and support">
            <h4 className="mb-4 text-lg font-bold text-white">Support</h4>
            <ul className="space-y-3">
              <li><Link to="/about" className={linkClass}>About Us</Link></li>
              <li><button type="button" onClick={() => setSupport("help")} className={linkClass}>Help Center</button></li>
              <li><button type="button" onClick={() => setSupport("contact")} className={linkClass}>Contact Us</button></li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h4 className="mb-4 text-lg font-bold text-white">Legal</h4>
            <ul className="space-y-3">
              <li><Link to="/terms" className={linkClass}>Terms and Conditions</Link></li>
              <li><Link to="/privacy" className={linkClass}>Privacy Policy</Link></li>
            </ul>
          </nav>
        </div>
        <hr className="my-8 border-gray-400" />

        <div className="text-center text-xs text-[#676879]">
          &copy; {new Date().getFullYear()} Givr.ng. All rights reserved. Built for Nigerian communities.
        </div>
      </div>

      {support && <SupportDialog key={support} view={support} onClose={close} />}
    </footer>
  );
}
