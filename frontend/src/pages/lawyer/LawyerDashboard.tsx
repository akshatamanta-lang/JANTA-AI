import React from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  UserCheck,
  ShieldCheck,
  Inbox,
  Calendar,
  Settings,
  Scale,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context';

export const LawyerDashboard: React.FC = () => {
  const { user } = useAuth();

  const lawyerWorkflows = [
    {
      title: 'Professional Profile',
      description:
        'Manage your advocate profile, legal practice specializations, and regional language communication preferences.',
      path: '/lawyer/profile',
      icon: UserCheck,
      tag: 'Advocate Profile',
      accent: 'amber',
    },
    {
      title: 'Bar Council Verification Status',
      description:
        'Inspect your state Bar Council enrollment verification clearance and administrative authorization level.',
      path: '/lawyer/verification',
      icon: ShieldCheck,
      tag: 'Compliance Check',
      accent: 'emerald',
    },
    {
      title: 'Citizen Consultation Requests',
      description:
        'Review incoming notice advisory requests submitted by citizens who have authorized dossier sharing.',
      path: '/lawyer/consultations/requests',
      icon: Inbox,
      tag: 'Incoming Intake',
      accent: 'blue',
    },
    {
      title: 'Active Case Consultations',
      description:
        'Access citizen-shared notice files, AI chronology reports, and schedule legal drafting reviews.',
      path: '/lawyer/consultations',
      icon: Calendar,
      tag: 'Active Matters',
      accent: 'indigo',
    },
    {
      title: 'Practice & Advisory Settings',
      description:
        'Configure consultation availability, acceptable case categories, and notice review preferences.',
      path: '/lawyer/settings',
      icon: Settings,
      tag: 'Practice Config',
      accent: 'slate',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Lawyer Welcome Banner */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Advocate Workspace Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
              Advocate Legal Portal
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              Logged in as <strong className="text-slate-900">{user?.name}</strong> ({user?.email}).
              Provide structured legal advisory and notice assessment for Indian citizens seeking verified representation.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-1.5 shrink-0">
            <div className="flex items-center space-x-2 text-slate-700 font-semibold">
              <Scale className="w-3.5 h-3.5 text-amber-600" />
              <span>Role: Authorized Advocate</span>
            </div>
            <div className="text-slate-500 text-[11px]">
              Ethics: <span className="font-medium text-slate-700">Advocates Act, 1961</span>
            </div>
          </div>
        </div>
      </section>

      {/* Lawyer Workflows Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F294A] flex items-center space-x-2">
            <Briefcase className="w-5 h-5 text-amber-600" />
            <span>Advocate Practice Modules</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your legal consultations and verified citizen dossier handoffs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {lawyerWorkflows.map((workflow) => {
            const Icon = workflow.icon;
            return (
              <div
                key={workflow.path}
                className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs hover:border-amber-500/50 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                      {workflow.tag}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0F294A] group-hover:text-amber-700 transition-colors">
                    {workflow.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {workflow.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">Advocate Portal</span>
                  <Link
                    to={workflow.path}
                    className="inline-flex items-center space-x-1.5 text-xs font-bold text-amber-700 hover:text-amber-800 transition-colors"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ethical Code Compliance Banner */}
      <section className="bg-amber-50/50 rounded-xl border border-amber-100 p-5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold block">Client Privilege & Ethical Compliance</span>
            <span className="text-amber-700/80">
              Advocates must adhere strictly to Bar Council of India standards. Citizen notices shared on this platform are confidential.
            </span>
          </div>
        </div>
        <div className="font-mono text-[11px] text-amber-600 shrink-0">
          Enrolled Role: Lawyer
        </div>
      </section>
    </div>
  );
};
