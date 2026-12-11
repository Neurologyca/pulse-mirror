import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";
import WelcomePage from "./pages/WelcomePage";
import DashboardPage from "./pages/DashboardPage";
import GuidedSessionsPage from "./pages/GuidedSessionsPage";
import CapturePage from "./pages/CapturePage";
import Results2Page from "./pages/Results2Page";
import SessionsPage from "./pages/SessionsPage";
import NotFoundPage from "./pages/NotFoundPage";

export default function App() {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        {/* Public */}
        <Route path="/" element={<WelcomePage />} />

        {/* Protected: requires a signed-in backend user */}
        <Route element={<ProtectedRoute />}>
          {/* Capture runs fullscreen, no sidebar */}
          <Route path="/capture" element={<CapturePage />} />
          <Route element={<AppLayout />}>
            <Route path="/home" element={<DashboardPage />} />
            <Route path="/guided-sessions" element={<GuidedSessionsPage />} />
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/results2/:userProtocolId/:protocolMechanicId" element={<Results2Page />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
