import React from 'react';
import { ShieldCheck, CheckCircle2, ArrowRight, Award } from 'lucide-react';
import { Link } from 'react-router-dom';

export const VerificationStatusPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold mb-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Bar Council Compliance</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Advocate Verification Status</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Track the status of your State Bar Council credentials and administrative clearance.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-emerald-100">
          <Award className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Bar Council Authorization Lifecycle</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Enrolled advocates must submit their Bar Council of India registration certificates. Once validated by the JANTA-AI administrative committee, citizen consultation handoffs are enabled.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Verification Pipeline Stages</span>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-slate-500 pl-1">
            <li>Advocate Account Creation with Role 'Lawyer'</li>
            <li>Bar Council Enrollment Number Submission</li>
            <li>Administrative Credential Validation</li>
            <li>Public Consultation Directory Clearance</li>
          </ol>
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
