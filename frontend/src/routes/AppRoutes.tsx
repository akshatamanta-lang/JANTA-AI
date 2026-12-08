import React from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Navbar, AuthenticatedLayout } from '../components/layout';
import { HomePage, LoginPage, RegisterPage, UnauthorizedPage } from '../pages/public';
import {
  CitizenDashboard,
  MyNoticesPage,
  NoticeDetailPage,
  MyCasesPage,
  CaseDetailPage,
  LegalQAPage,
  LawyerAssistancePage,
  CitizenProfilePage
} from '../pages/citizen';
import {
  AdminDashboard,
  UserManagementPage,
  LawyerVerificationPage,
  LegalKnowledgeBasePage,
  FeedbackManagementPage,
  SystemMonitoringPage
} from '../pages/admin';
import {
  LawyerDashboard,
  ProfessionalProfilePage,
  VerificationStatusPage,
  ConsultationRequestsPage,
  MyConsultationsPage,
  LawyerSettingsPage
} from '../pages/lawyer';
import { RoleRoute } from './RoleRoute';

/**
 * Public Layout Wrapper for non-portal screens
 */
const PublicLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 JANTA-AI — Government Legal Notice Understanding Platform.</p>
          <p className="text-center sm:text-right text-slate-400">
            Encrypted with Argon2id & stateless JWT authentication.
          </p>
        </div>
      </footer>
    </div>
  );
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Pages with Top Navbar Layout */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
      </Route>

      {/* Citizen Portal (Role: Citizen only) */}
      <Route
        path="/citizen"
        element={
          <RoleRoute allowedRoles={['Citizen']}>
            <AuthenticatedLayout />
          </RoleRoute>
        }
      >
        <Route index element={<CitizenDashboard />} />
        <Route path="notices" element={<MyNoticesPage />} />
        <Route path="notices/:noticeId" element={<NoticeDetailPage />} />
        <Route path="cases" element={<MyCasesPage />} />
        <Route path="cases/:caseId" element={<CaseDetailPage />} />
        <Route path="qa" element={<LegalQAPage />} />
        <Route path="lawyers" element={<LawyerAssistancePage />} />
        <Route path="profile" element={<CitizenProfilePage />} />
      </Route>

      {/* Admin Portal (Role: Admin only) */}
      <Route
        path="/admin"
        element={
          <RoleRoute allowedRoles={['Admin']}>
            <AuthenticatedLayout />
          </RoleRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<UserManagementPage />} />
        <Route path="lawyers" element={<LawyerVerificationPage />} />
        <Route path="knowledge-base" element={<LegalKnowledgeBasePage />} />
        <Route path="feedback" element={<FeedbackManagementPage />} />
        <Route path="system" element={<SystemMonitoringPage />} />
      </Route>

      {/* Lawyer Portal (Role: Lawyer only) */}
      <Route
        path="/lawyer"
        element={
          <RoleRoute allowedRoles={['Lawyer']}>
            <AuthenticatedLayout />
          </RoleRoute>
        }
      >
        <Route index element={<LawyerDashboard />} />
        <Route path="profile" element={<ProfessionalProfilePage />} />
        <Route path="verification" element={<VerificationStatusPage />} />
        <Route path="consultations/requests" element={<ConsultationRequestsPage />} />
        <Route path="consultations" element={<MyConsultationsPage />} />
        <Route path="settings" element={<LawyerSettingsPage />} />
      </Route>

      {/* Fallback Catch-All */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
