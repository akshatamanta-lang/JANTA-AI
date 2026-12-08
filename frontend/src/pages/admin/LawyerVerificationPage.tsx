import React from 'react';
import { UserCheck, ShieldCheck, ArrowRight, Award } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LawyerVerificationPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-2">
          <UserCheck className="w-3.5 h-3.5" />
          <span>Advocate Compliance</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Lawyer Verification Pipeline</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Review state Bar Council enrollment records and authorize advocate accounts for citizen notice review handoffs.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-blue-100">
          <Award className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Advocate Credential Vetting</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          To maintain strict ethical and legal compliance under the Advocates Act, 1961, legal practitioners must be verified by administrators before receiving consultation requests.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>Verification Criteria</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-500 pl-1">
            <li>Valid Bar Council Enrollment Number (e.g., KAR/XXXX/YYYY)</li>
            <li>Active certificate of practice from respective State Bar Council</li>
            <li>Designated practice domains (Civil, Criminal, Consumer, Revenue)</li>
          </ul>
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
