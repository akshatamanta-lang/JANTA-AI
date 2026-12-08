import React from 'react';
import { Briefcase, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context';

export const LawyerHome: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
        <div className="flex items-center space-x-3 text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100 w-fit text-xs font-semibold mb-4">
          <CheckCircle2 className="w-4 h-4" />
          <span>Authenticated Advocate Session</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A]">
          Advocate Portal
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Welcome, Adv. {user?.name}. Your dedicated legal professional console.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Advocate Email</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block truncate">{user?.email}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Assigned Role</span>
            <span className="font-semibold text-amber-700 text-sm mt-0.5 block">{user?.role}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">Verification Status</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block">Credentials Active</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-[#0F294A] flex items-center space-x-2">
          <Briefcase className="w-4 h-4 text-amber-600" />
          <span>Advocate Workspace Readiness</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Bar profile and authorized citizen consultation management will be integrated in Phase 7.
        </p>
      </div>
    </div>
  );
};
