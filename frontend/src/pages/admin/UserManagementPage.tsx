import React from 'react';
import { Users, Shield, Terminal, ArrowRight, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const UserManagementPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold mb-2">
          <Users className="w-3.5 h-3.5" />
          <span>Role-Based Access Control</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">User Management & Permissions</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Review system users, enforce role boundaries, and govern administrator provisioning across the platform.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-indigo-100">
          <Shield className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Administrative Provisioning Architecture</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Public user registration is restricted to the Citizen role. Administrator accounts cannot be created via public APIs to prevent privilege escalation.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <Terminal className="w-4 h-4 text-indigo-600" />
            <span>Secure Admin CLI Provisioning</span>
          </div>
          <p>
            Administrators are provisioned securely via the dedicated backend utility:
          </p>
          <code className="block bg-slate-900 text-slate-200 p-2.5 rounded-md font-mono text-[11px]">
            python scripts/manage_admin.py --create
          </code>
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5 pt-2">
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <span>Last-Admin Protection</span>
          </div>
          <p>
            The database safeguards prevent demoting or deleting the last active Administrator account.
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <Link
            to="/admin"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800"
          >
            <span>Return to Dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
