import { Route, Routes, } from "react-router-dom"

import { PageNotFound } from "./pages/Volunteer/404 Page";
import { DashboardPage } from "./pages/Volunteer/dashboardPage";
import { RequireAuth } from "./components/Auth/RequireAuth"
import { VerificationCompletePage } from "./pages/VerificationCompletePage";
import ComingSoon from "./pages/Volunteer/comingSoon";
import { CertificateVerificationPage } from "./pages/Volunteer/certificateVerificationPage";
import { WebsocketConnection } from "./components/Chat/socketConnection";

export const VolunteerApp: React.FC = function () {

  return <>
    <Routes>
      <Route index element={<RequireAuth user="volunteer">
        <WebsocketConnection>
          <DashboardPage/>
        </WebsocketConnection>
      </RequireAuth>} />
      {/* Paystack returns here after the verification fee; the backend must use this as its callback_url */}
      <Route path="verification/complete" element={<RequireAuth user="volunteer"><VerificationCompletePage role="volunteer"/></RequireAuth>}/>
      <Route path="organizations" element={<ComingSoon dashboardPath="/volunteer"/>}/>
      <Route path="certificates" element={<CertificateVerificationPage public />}/>
      <Route path="certificates/verify/:certId" element={<CertificateVerificationPage public />}/>
      <Route path="*" element={<PageNotFound toDashBoard="/volunteer" />} />
    </Routes>

  </>

}