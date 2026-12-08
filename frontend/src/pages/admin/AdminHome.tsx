import React from 'react';
import { Users, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context';

export const AdminHome: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
        <div className="flex items-center space-x-3 text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 w-fit text-xs font-semibold mb-4">
          <CheckCircle2 className="w-4 h-4" />
          <span>Authenticated Administrator Session</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A]">
          Administrator Console
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Welcome, {user?.name}. You hold system administrator privileges to manage users and statutory legal acts.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Administrator Account</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block truncate">{user?.email}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Verified Role</span>
            <span className="font-semibold text-indigo-700 text-sm mt-0.5 block">{user?.role}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Administrative Clearance</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block">Full RBAC Oversight</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-[#0F294A] flex items-center space-x-2">
          <Users className="w-4 h-4 text-indigo-600" />
          <span>Admin Modules Status</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Role-based route authorization verified. User directory table and statutory document vector ingestion studio will unlock in Phase 6.
        </p>
      </div>
    </div>
  );
};
