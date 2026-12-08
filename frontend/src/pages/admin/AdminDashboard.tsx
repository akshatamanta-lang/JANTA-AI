import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Database,
  MessageSquare,
  Activity,
  Shield,
  CheckCircle2,
  Lock,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../../context';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();

  const adminWorkflows = [
    {
      title: 'User Management & RBAC',
      description:
        'Oversee platform accounts, inspect role assignments (Citizen, Lawyer, Admin), and review access permissions.',
      path: '/admin/users',
      icon: Users,
      tag: 'Access Governance',
      accent: 'indigo',
    },
    {
      title: 'Lawyer Verification Pipeline',
      description:
        'Review advocate enrollment credentials, verify state Bar Council certificates, and authorize legal consultation clearance.',
      path: '/admin/lawyers',
      icon: UserCheck,
      tag: 'Advocate Compliance',
      accent: 'blue',
    },
    {
      title: 'Legal Knowledge Base & Vector Index',
      description:
        'Manage statutory Indian acts, review semantic chunking configurations, and monitor pgvector index health.',
      path: '/admin/knowledge-base',
      icon: Database,
      tag: 'Statutory Data',
      accent: 'teal',
    },
    {
      title: 'Platform Feedback & Quality',
      description:
        'Inspect citizen feedback on legal notice analysis accuracy, multilingual translation quality, and system issues.',
      path: '/admin/feedback',
      icon: MessageSquare,
      tag: 'Quality Assurance',
      accent: 'purple',
    },
    {
      title: 'System Health & Telemetry',
      description:
        'Monitor FastAPI backend responsiveness, PostgreSQL connection pooling, and LLM inference response times.',
      path: '/admin/system',
      icon: Activity,
      tag: 'System Health',
      accent: 'emerald',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Admin Welcome Banner */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
              <Shield className="w-3.5 h-3.5" />
              <span>Administrator Clearance Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
              Administrative Control Center
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              Logged in as <strong className="text-slate-900">{user?.name}</strong> ({user?.email}).
              Centralized administrative governance for user authorization, legal statutes, and platform infrastructure.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center space-x-2 text-slate-700 font-semibold">
              <Lock className="w-3.5 h-3.5 text-indigo-600" />
              <span>Privilege Level: Super Admin</span>
            </div>
            <div className="text-slate-500 text-[11px]">
              Database: <span className="font-mono text-slate-700">janta_ai_antigravity</span>
            </div>
          </div>
        </div>
      </section>

      {/* Admin Workflows Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center space-x-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            <span>Administrative Management Domains</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dedicated oversight tools strictly isolated to platform administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {adminWorkflows.map((workflow) => {
            const Icon = workflow.icon;
            return (
              <div
                key={workflow.path}
                className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs hover:border-indigo-500/50 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                      {workflow.tag}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0F294A] group-hover:text-indigo-700 transition-colors">
                    {workflow.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {workflow.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">Admin Clearance</span>
                  <Link
                    to={workflow.path}
                    className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800 transition-colors"
                  >
                    <span>Manage</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security Governance Notice */}
      <section className="bg-indigo-50/50 rounded-xl border border-indigo-100 p-5 text-xs text-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-indigo-100 text-indigo-800 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold block">RBAC Enforcement Active</span>
            <span className="text-indigo-700/80">
              Only authenticated users with the database role 'Admin' have clearance to access these endpoints.
            </span>
          </div>
        </div>
        <div className="font-mono text-[11px] text-indigo-600 shrink-0">
          Last-Admin Protection: Enforced
        </div>
      </section>
    </div>
  );
};
