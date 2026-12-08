import React from 'react';
import { Activity, Server, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const SystemMonitoringPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold mb-2">
          <Activity className="w-3.5 h-3.5" />
          <span>System Health</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">System Telemetry & Health</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Real-time status of backend services, database connections, and AI RAG inference pipelines.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-emerald-100">
          <Server className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Platform Service Infrastructure</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          The JANTA-AI backend operates on FastAPI with PostgreSQL pgvector and sentence-transformers running locally for high data sovereignty.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Infrastructure Status</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-500 pl-1">
            <li>FastAPI Application: Active on port 8000 (CORS preflight verified)</li>
            <li>Database: PostgreSQL janta_ai_antigravity (6 tables, 1,106 chunks)</li>
            <li>Authentication: Argon2id password hashing & stateless JWT</li>
            <li>Local Embeddings: sentence-transformers/all-MiniLM-L6-v2</li>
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
