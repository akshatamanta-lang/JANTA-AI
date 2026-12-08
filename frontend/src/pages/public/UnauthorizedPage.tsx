import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useAuth } from '../../context';

export const UnauthorizedPage: React.FC = () => {
  const { user, role } = useAuth();

  const getHomeDestination = (): string => {
    switch (role) {
      case 'Admin':
        return '/admin';
      case 'Lawyer':
        return '/lawyer';
      case 'Citizen':
        return '/citizen';
      default:
        return '/';
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 mx-auto flex items-center justify-center shadow-sm">
          <ShieldAlert className="w-9 h-9" />
        </div>

        <div>
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest bg-rose-100/60 px-3 py-1 rounded-full border border-rose-200">
            HTTP 403 Forbidden
          </span>
          <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            You do not possess the required permissions or role privileges to view this section.
          </p>
        </div>

        {user && role && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-xs text-slate-700 text-left space-y-1.5 shadow-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Current User:</span>
              <span className="font-semibold">{user.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assigned Role:</span>
              <span className="font-semibold text-teal-700">{role}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to={getHomeDestination()}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#1D4573] transition-colors shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Return to My Portal</span>
          </Link>
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Public Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
