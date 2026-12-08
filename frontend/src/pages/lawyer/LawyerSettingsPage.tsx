import React from 'react';
import { Settings, Sliders, ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LawyerSettingsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold mb-2">
          <Settings className="w-3.5 h-3.5" />
          <span>Practice Preferences</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Advocate Practice Settings</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Configure notice intake availability, legal specialization preferences, and regional notification channels.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-slate-100 text-slate-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-slate-200">
          <Sliders className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Practice Configuration</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Set whether you are currently accepting new citizen notice reviews, select preferred court jurisdictions (High Court, District Courts), and designate supported languages.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <ShieldCheck className="w-4 h-4 text-slate-600" />
            <span>Advocate Autonomy</span>
          </div>
          <p>
            Advocates retain full discretion to accept or decline citizen consultation requests based on professional availability and domain specialization.
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <Link
            to="/lawyer"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-amber-700 hover:text-amber-800"
          >
            <span>Return to Dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
