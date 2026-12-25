import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar, {
  APP_TABS,
  DesktopTools,
  MobileHeader,
  MobileNav,
} from "./components/Navbar";
import DocumentRagPage from "./pages/DocumentRagPage";
import ImageOptimizerPage from "./pages/ImageOptimizerPage";
import JobTrackerPage from "./pages/JobTrackerPage";
import ResumeAnalyzerPage from "./pages/ResumeAnalyzerPage";
import SettingsPage from "./pages/SettingsPage";
import WriterPage from "./pages/WriterPage";

function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const tab = APP_TABS.find((item) => item.to === pathname);
    document.title = tab ? `${tab.label} · Doc Intelligence` : "Doc Intelligence";
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <PageTitle />
      <Navbar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <DesktopTools />
        <main className="min-h-0 flex-1 overflow-hidden px-3 py-3 pb-20 sm:px-5 sm:py-4 lg:px-6 lg:pb-5">
          <Routes>
            <Route path="/" element={<DocumentRagPage />} />
            <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
            <Route path="/tracker" element={<JobTrackerPage />} />
            <Route path="/images" element={<ImageOptimizerPage />} />
            <Route path="/writer" element={<WriterPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <MobileNav />
      </div>
    </div>
  );
}
