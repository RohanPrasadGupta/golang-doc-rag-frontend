import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import DocumentRagPage from "./pages/DocumentRagPage";
import JobTrackerPage from "./pages/JobTrackerPage";
import ResumeAnalyzerPage from "./pages/ResumeAnalyzerPage";

export default function App() {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <Navbar />
      <main className="mx-auto min-h-0 w-full max-w-7xl flex-1 overflow-hidden px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
        <Routes>
          <Route path="/" element={<DocumentRagPage />} />
          <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
          <Route path="/tracker" element={<JobTrackerPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
