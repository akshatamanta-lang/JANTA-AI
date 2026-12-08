import React from 'react';
import { Database, BookOpen, Layers, ArrowRight, Cpu } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LegalKnowledgeBasePage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold mb-2">
          <Database className="w-3.5 h-3.5" />
          <span>Vector Database</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#0F294A]">Legal Knowledge Base Management</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-xl">
          Inspect indexed statutory acts, dense vector embeddings, and chunk distribution in PostgreSQL pgvector.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-teal-50 text-teal-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-teal-100">
          <BookOpen className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">Statutory Corpus Architecture</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          The knowledge base ingests official gazettes and statutory acts, chunks sections with semantic overlap, and creates dense vectors using all-MiniLM-L6-v2 embeddings.
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <Cpu className="w-4 h-4 text-teal-600" />
            <span>Hybrid Search Mechanics</span>
          </div>
          <p>
            Combines dense cosine distance queries with exact full-text search and BM25-style term weighting via Reciprocal Rank Fusion (RRF).
          </p>
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5 pt-2">
            <Layers className="w-4 h-4 text-teal-600" />
            <span>Active Knowledge Entities</span>
          </div>
          <p>
            Statutory documents: Bharatiya Nyaya Sanhita (BNS), Motor Vehicles Act, Consumer Protection Act.
          </p>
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
