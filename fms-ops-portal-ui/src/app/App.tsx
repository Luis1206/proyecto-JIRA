import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '../shared/api/client';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './layout/AppLayout';
import type { Member } from '../entities/member/model/types';

// Route-level code splitting (lazy chunks per page)
const LoginPage = lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ChangePasswordPage = lazy(() =>
  import('../pages/ChangePasswordPage').then((m) => ({ default: m.ChangePasswordPage }))
);
const OverviewRadarPage = lazy(() =>
  import('../pages/OverviewRadarPage').then((m) => ({ default: m.OverviewRadarPage }))
);
const MyWorkspacePage = lazy(() =>
  import('../pages/MyWorkspacePage').then((m) => ({ default: m.MyWorkspacePage }))
);
const InboxTriagePage = lazy(() =>
  import('../pages/InboxTriagePage').then((m) => ({ default: m.InboxTriagePage }))
);
const AreaWorkspacePage = lazy(() =>
  import('../pages/AreaWorkspacePage').then((m) => ({ default: m.AreaWorkspacePage }))
);
const DocumentsHubPage = lazy(() =>
  import('../pages/DocumentsHubPage').then((m) => ({ default: m.DocumentsHubPage }))
);
const AnnouncementsPage = lazy(() =>
  import('../pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage }))
);
const UsersAdminPage = lazy(() =>
  import('../pages/UsersAdminPage').then((m) => ({ default: m.UsersAdminPage }))
);

const queryClient = new QueryClient();

function PageFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-xs text-[#5F6C68]">
      Cargando vista...
    </div>
  );
}

function AppRoutes() {
  const { member, initialized, setMember, setInitialized } = useAuthStore();

  useEffect(() => {
    apiClient
      .get<{ member: Member | null }>('/auth/me')
      .then((res) => setMember(res.data.member))
      .catch(() => setMember(null))
      .finally(() => setInitialized(true));
  }, [setMember, setInitialized]);

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs text-[#5F6C68]">
        Cargando FMS Ops Portal...
      </div>
    );
  }

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={member ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route
          path="/change-password"
          element={member ? <ChangePasswordPage /> : <Navigate to="/login" replace />}
        />
        <Route
          element={
            !member ? (
              <Navigate to="/login" replace />
            ) : member.mustChangePassword ? (
              <Navigate to="/change-password" replace />
            ) : (
              <AppLayout />
            )
          }
        >
          <Route path="/" element={<OverviewRadarPage />} />
          <Route path="/my-workspace" element={<MyWorkspacePage />} />
          <Route path="/inbox" element={<InboxTriagePage />} />
          <Route path="/areas/:areaCode" element={<AreaWorkspacePage />} />
          <Route path="/documents" element={<DocumentsHubPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/admin/users" element={<UsersAdminPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
