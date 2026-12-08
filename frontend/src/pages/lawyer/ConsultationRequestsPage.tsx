import React from 'react';
import { Inbox, FileText, ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ConsultationRequestsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-2">
          <Inbox className="w-3.5 h-3.5" />
          <span>Intake Queue</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Citizen Consultation Requests</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Review incoming requests from citizens who have opted to share analyzed notice dossiers for formal legal evaluation.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-blue-100">
          <FileText className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Notice Consultation Intake</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          When citizens request an advocate's review, their encrypted notice summary and extracted dispute timeline will appear in this intake queue for acceptance.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>Consultation Intake Protocol</span>
          </div>
          <p>
            Zero fake consultation records are populated. Actual citizen requests will populate here dynamically once citizens initiate case handoffs in future modules.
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
