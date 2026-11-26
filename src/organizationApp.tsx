import { Route, Routes } from "react-router-dom"
import { DashboardPage } from "./pages/Organization/dashboardPage" 
import { RequireAuth } from "./components/Auth/RequireAuth"
import { VerificationCompletePage } from "./pages/VerificationCompletePage"
import ComingSoon from "./pages/Volunteer/comingSoon"
import { PageNotFound } from "./pages/Volunteer/404 Page"
import { WebsocketConnection } from "./components/Chat/socketConnection"
import { CertificateVerificationPage } from "./pages/Volunteer/certificateVerificationPage"

export const OrganizationApp: React.FC = function () {
    return <Routes>
        <Route index element={<RequireAuth user="organization">
            <WebsocketConnection>
                <DashboardPage />
            </WebsocketConnection>
          </RequireAuth>} />

        {/* Paystack returns here after the verification fee; the backend must use this as its callback_url */}
        <Route path="verification/complete" element={<RequireAuth user="organization"><VerificationCompletePage role="organization"/></RequireAuth>}/>
        <Route path="organizations" element={<ComingSoon dashboardPath="/organization"/>}/>
        <Route path="certificates" element={<CertificateVerificationPage isOrganization public />}/>
        <Route path="certificates/verify/:certId" element={<CertificateVerificationPage isOrganization public />}/>
        <Route path="*" element={<PageNotFound toDashBoard="/organization" />} />
        
    </Routes>
}