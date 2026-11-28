import React, { useCallback, useEffect, useState } from "react";
import { api } from "./api/client";
import { Layout } from "./components/Layout";
import { QuickIssueModal } from "./components/QuickIssueModal";
import { ToastContainer } from "./components/ui/ToastContainer";
import { AuthorsPage } from "./pages/AuthorsPage";
import { BooksPage } from "./pages/BooksPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DatabaseOpsPage } from "./pages/DatabaseOpsPage";
import { FinesPage } from "./pages/FinesPage";
import { IssueReturnPage } from "./pages/IssueReturnPage";
import { MembersPage } from "./pages/MembersPage";
import { ReportsPage } from "./pages/ReportsPage";

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [systemStatus, setSystemStatus] = useState(null);
  const [quickIssueOpen, setQuickIssueOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    api
      .getSystemStatus()
      .then(setSystemStatus)
      .catch(() => {
        setSystemStatus({
          activeProvider: "offline",
          oracle: { state: "unavailable", message: "Backend API unreachable." },
          mongodb: { state: "unavailable", message: "Backend API unreachable." },
        });
      });
  }, []);

  const bumpRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  return (
    <>
      <Layout
        activePage={activePage}
        onNavigate={setActivePage}
        systemStatus={systemStatus}
        onQuickIssue={() => setQuickIssueOpen(true)}
      >
        {activePage === "dashboard" && (
          <DashboardPage
            onNavigate={setActivePage}
            onQuickIssue={() => setQuickIssueOpen(true)}
            onNotify={notify}
            refreshKey={refreshKey}
          />
        )}
        {activePage === "books" && <BooksPage onNotify={notify} refreshKey={refreshKey} />}
        {activePage === "authors" && <AuthorsPage onNotify={notify} refreshKey={refreshKey} />}
        {activePage === "members" && <MembersPage onNotify={notify} refreshKey={refreshKey} />}
        {activePage === "issues" && (
          <IssueReturnPage
            onQuickIssue={() => setQuickIssueOpen(true)}
            onNotify={notify}
            refreshKey={refreshKey}
            onDataMutated={bumpRefresh}
          />
        )}
        {activePage === "fines" && (
          <FinesPage onNotify={notify} refreshKey={refreshKey} onDataMutated={bumpRefresh} />
        )}
        {activePage === "reports" && <ReportsPage onNotify={notify} refreshKey={refreshKey} />}
        {activePage === "db-ops" && <DatabaseOpsPage systemStatus={systemStatus} onNotify={notify} />}
      </Layout>

      <QuickIssueModal
        open={quickIssueOpen}
        onClose={() => setQuickIssueOpen(false)}
        onSuccess={bumpRefresh}
        onNotify={notify}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
