import React from 'react';
import { MessageSquare, ThumbsUp, ArrowRight, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export const FeedbackManagementPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-semibold mb-2">
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Quality Assurance</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Feedback & Accuracy Auditing</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Review citizen feedback on AI notice summaries, regional translation accuracy, and statutory citations.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-purple-50 text-purple-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-purple-100">
          <ThumbsUp className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Continuous AI Quality Evaluation</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Citizens and advocates can flag discrepancies between AI-generated notice summaries and the original document text, helping administrators audit model hallucinations.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <ShieldAlert className="w-4 h-4 text-purple-600" />
            <span>Audit Objectives</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-500 pl-1">
            <li>Flag potential hallucinated deadlines or financial claims</li>
            <li>Evaluate regional Kannada/Hindi voice synthesis naturalness</li>
            <li>Identify missing statutory acts required for citizen notice defense</li>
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
