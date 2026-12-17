import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '../shared/api/client';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './layout/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { OverviewRadarPage } from '../pages/OverviewRadarPage';
import { MyWorkspacePage } from '../pages/MyWorkspacePage';
import { DocumentsHubPage } from '../pages/DocumentsHubPage';
import { AnnouncementsPage } from '../pages/AnnouncementsPage';
import { UsersAdminPage } from '../pages/UsersAdminPage';
import { InboxTriagePage } from '../pages/InboxTriagePage';
import { AreaWorkspacePage } from '../pages/AreaWorkspacePage';
import type { Member } from '../entities/member/model/types';

const queryClient = new QueryClient();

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
