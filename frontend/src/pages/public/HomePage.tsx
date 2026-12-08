import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, Users, Briefcase, ArrowRight, Server, Bot, Mic } from 'lucide-react';
import { useAuth } from '../../context';
import { APP_CONFIG } from '../../utils/config';

export const HomePage: React.FC = () => {
  const { isAuthenticated, user, role } = useAuth();

  const getRoleDestination = (): string => {
    switch (role) {
      case 'Admin':
        return '/admin';
      case 'Lawyer':
        return '/lawyer';
      case 'Citizen':
      default:
        return '/citizen';
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="bg-white rounded-xl border border-slate-200/80 p-8 shadow-sm">
        <div className="max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold uppercase tracking-wider mb-4 border border-teal-100">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Civic Legal Empowerment Platform</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F294A] tracking-tight">
            Demystifying Legal Notices for Every Indian Citizen
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            Upload legal notices, understand rights and liabilities in your mother tongue, 
            analyze multi-document disputes, and query statutory Indian laws with AI precision.
          </p>

          <div className="mt-6 flex flex-wrap gap-4 items-center">
            {isAuthenticated && user && role ? (
              <Link
                to={getRoleDestination()}
                className="inline-flex items-center space-x-2 bg-[#0F294A] hover:bg-[#1D4573] text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm"
              >
                <span>Enter {role} Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center space-x-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-sm"
                >
                  <span>Get Started as Citizen</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center space-x-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors"
                >
                  <span>Sign In</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Role-Based Overview Grid */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#0F294A]">Role-Based Experiences</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Citizen Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0F294A]">Citizen Portal</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Notice analysis, regional voice assistance, statutory Q&A, and case dossiers.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-teal-700">Citizen Route: /citizen</span>
            </div>
          </div>

          {/* Admin Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0F294A]">Admin Portal</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                RBAC user directory, statutory act vector ingestion, and system health monitoring.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-indigo-700">Admin Route: /admin</span>
            </div>
          </div>

          {/* Lawyer Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
                <Briefcase className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#0F294A]">Lawyer Portal</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Advocate profile, verification status, and authorized citizen case reviews.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-amber-700">Lawyer Route: /lawyer</span>
            </div>
          </div>
        </div>
      </section>

      {/* Backend Status Info */}
      <section className="bg-slate-100 rounded-xl border border-slate-200/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-600">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Configured FastAPI Backend</h3>
              <p className="text-xs text-slate-500">
                Connected Base URL: <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">{APP_CONFIG.apiBaseUrl}</code>
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3 text-xs text-slate-600">
            <div className="flex items-center space-x-1">
              <Bot className="w-4 h-4 text-teal-600" />
              <span>Gemini Legal RAG</span>
            </div>
            <span>•</span>
            <div className="flex items-center space-x-1">
              <Mic className="w-4 h-4 text-teal-600" />
              <span>Web Speech API</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
