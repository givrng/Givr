import { Navigate, Route, Routes, useNavigate } from "react-router-dom"
import LandingPage from "./pages/landingpage"
import { SignInPage } from "./pages/signIn"
import { SignUpPage } from "./pages/signup"
import { VolunteerApp } from "./volunteerApp"
import { OrganizationApp } from "./organizationApp"
import { IndividualApp } from "./individualApp"
import { PageNotFound } from "./pages/Volunteer/404 Page"

import { AuthenticatedFlagProvider } from "./components/Auth/AuthContext"
import { CertificateVerificationPage } from "./pages/Volunteer/certificateVerificationPage"
import { lazy, Suspense, type ReactNode } from "react"

// Loaded on demand: the policy text is ~35 KB that most visitors never open
const AboutPage = lazy(() => import("./pages/public/AboutPage"))
const LegalPage = lazy(() => import("./pages/public/LegalPage"))
const OnDemand = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<div className="min-h-screen bg-[#F7FAFC]" aria-busy="true" />}>{children}</Suspense>
)

export const IndexPage = ()=>{
    const navigate = useNavigate()

    return (
      <>
        <AuthenticatedFlagProvider>
          <Routes>
            <Route
              index
              element={
                <LandingPage
                  onToVolunteerSignUp={() => navigate("/signup/volunteer")}
                  onToOrgSignUp={() => navigate("/signup/organization")}
                  onToIndividualSignUp={() => navigate("/signup/volunteer")}
                  onToSignIn={() => navigate("/signin")}
                  onToSignUp={() => navigate("/signup")}
                />
              }
            />
            <Route
              path="signin/*"
              element={
                <SignInPage
                  onToDashboard={() => navigate("/dashboard")}
                  onToSignUp={() => navigate("/signin")}
                  toForgotPassword="/forgot-password"
                  toSignUp="/signup"
                />
              }
            />
            <Route path="signup/*" element={<SignUpPage />} />
            <Route path="about" element={<OnDemand><AboutPage /></OnDemand>} />
            <Route path="terms" element={<OnDemand><LegalPage document="terms" /></OnDemand>} />
            <Route path="privacy" element={<OnDemand><LegalPage document="privacy" /></OnDemand>} />
            <Route path="volunteer/*" element={<VolunteerApp />} />
            <Route path="organization/*" element={<OrganizationApp />} />
            <Route path="individual/*" element={<IndividualApp />} />
            <Route
              path="*"
              element={<PageNotFound toDashBoard="/" />}
            />
            {/* "Opportunities" and "Organizations" send visitors to the matching role's pages;
                RequireAuth there asks them to sign in with the right account type and brings them back */}
            <Route path="/opportunities" element={<Navigate to="/volunteer?tab=opportunities" replace />} />
            <Route path="/organizations" element={<Navigate to="/organization" replace />} />
            <Route path="/certificates/*" element={<CertificateVerificationPage public />} />
          </Routes>
        </AuthenticatedFlagProvider>
      </>
    );
}