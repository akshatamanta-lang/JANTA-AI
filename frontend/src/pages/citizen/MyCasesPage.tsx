import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  FolderOpen,
  Plus,
  Search,
  Filter,
  RotateCw,
  Calendar,
  AlertTriangle,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Tag,
  FileText,
  X,
  CheckCircle2,
  Briefcase
} from 'lucide-react';
import { getCasesApi, createCaseApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import { LegalCase, CaseCreateRequest } from '../../types';

export const MyCasesPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create Case Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDomain, setNewDomain] = useState<string>('');
  const [newDescription, setNewDescription] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successFeedback, setSuccessFeedback] = useState<string | null>(null);

  // Fetch real cases belonging to the authenticated citizen
  const {
    data: cases,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<LegalCase[]>({
    queryKey: ['cases'],
    queryFn: getCasesApi,
  });

  // Create Case Mutation
  const createMutation = useMutation({
    mutationFn: (payload: CaseCreateRequest) => createCaseApi(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsCreateModalOpen(false);
      setNewTitle('');
      setNewDomain('');
      setNewDescription('');
      setValidationError(null);
      setSuccessFeedback(t('cases.createSuccess', 'Case dossier created successfully'));
      setTimeout(() => setSuccessFeedback(null), 5000);
      if (data?.case_id) {
        navigate(`/citizen/cases/${data.case_id}`);
      }
    },
    onError: (err: unknown) => {
      setValidationError(getErrorMessage(err, 'Failed to create case dossier.'));
    },
  });

  const handleOpenCreateModal = () => {
    setNewTitle('');
    setNewDomain('');
    setNewDescription('');
    setValidationError(null);
    setIsCreateModalOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle || trimmedTitle.length < 2) {
      setValidationError(t('cases.titleRequired', 'Case title must be at least 2 characters long'));
      return;
    }
    setValidationError(null);
    createMutation.mutate({
      case_title: trimmedTitle,
      legal_domain: newDomain.trim() || null,
      case_description: newDescription.trim() || null,
    });
  };

  // Filter cases by search term and status
  const filteredCases = (cases || []).filter((item) => {
    const matchesSearch =
      !searchQuery.trim() ||
      item.case_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.legal_domain && item.legal_domain.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.case_description && item.case_description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ||
      item.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const getStatusBadgeStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'closed':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'pending':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-blue-50 text-blue-800 border-blue-200';
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-6xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold uppercase tracking-wide">
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('cases.badge', 'Case Dossier System')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
              {t('cases.title', 'My Case Dossiers')}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 max-w-2xl leading-relaxed">
              {t(
                'cases.subtitle',
                'Organize multiple related notices, legal replies, police complaints, and agreements into a single case dossier.'
              )}
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center space-x-2 bg-[#0F294A] hover:bg-[#1B4D89] text-white px-5 py-3 rounded-xl text-sm font-bold shadow-sm transition-all focus:ring-4 focus:ring-blue-100"
            >
              <Plus className="w-4 h-4" />
              <span>{t('cases.createButton', 'Create New Case Dossier')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Success Notification Banner */}
      {successFeedback && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex items-center space-x-3 text-emerald-800 text-sm font-semibold shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successFeedback}</span>
        </div>
      )}

      {/* 2. Search & Filter Bar */}
      <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('cases.searchPlaceholder', 'Search cases by title or legal domain...')}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-slate-50/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter & Refresh */}
          <div className="flex items-center space-x-3 shrink-0">
            <div className="inline-flex items-center space-x-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={t('cases.filterAll', 'Filter by status')}
                className="bg-transparent border-none text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">{t('cases.filterAll', 'All Cases')}</option>
                <option value="active">{t('cases.statusActive', 'Active')}</option>
                <option value="closed">{t('cases.statusClosed', 'Closed')}</option>
                <option value="pending">{t('cases.statusPending', 'Pending')}</option>
              </select>
            </div>

            <button
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh case dossiers"
              className="p-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs transition-colors"
            >
              <RotateCw className={`w-4 h-4 ${isFetching ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Content State Handlers */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">
            {t('common.loading', 'Loading case dossiers...')}
          </p>
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-xl mx-auto shadow-xs">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-red-900">
            {t('common.errorLoading', 'Failed to load case dossiers')}
          </h3>
          <p className="text-sm text-red-700 mt-1">
            {getErrorMessage(error, 'An error occurred while fetching your cases.')}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-4 px-4 py-2 bg-red-700 text-white rounded-lg text-xs font-semibold hover:bg-red-800 transition-colors"
          >
            {t('common.tryAgain', 'Try Again')}
          </button>
        </div>
      ) : cases?.length === 0 ? (
        /* Empty State (0 Cases Total) */
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto shadow-xs space-y-4">
          <div className="w-16 h-16 bg-blue-50 text-blue-700 rounded-2xl mx-auto flex items-center justify-center border border-blue-100">
            <Briefcase className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#0F294A]">
            {t('cases.emptyTitle', 'No Case Dossiers Yet')}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t(
              'cases.emptySubtitle',
              'Create your first case dossier to link multiple notices and replies together for combined AI analysis.'
            )}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center space-x-2 bg-[#0F294A] hover:bg-[#1B4D89] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{t('cases.createFirstCase', 'Create Your First Case Dossier')}</span>
          </button>
        </div>
      ) : filteredCases.length === 0 ? (
        /* Filter/Search yielded 0 matches */
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-md mx-auto shadow-xs space-y-3">
          <Search className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            {t('cases.noCasesFound', 'No cases match your search')}
          </h3>
          <p className="text-xs text-slate-500">
            {t('cases.noCasesFoundDesc', 'Try adjusting your search terms or filter criteria.')}
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            className="text-xs font-bold text-blue-700 hover:text-blue-800 underline"
          >
            {t('common.clearFilters', 'Clear search and filters')}
          </button>
        </div>
      ) : (
        /* Case Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCases.map((caseItem) => (
            <div
              key={caseItem.case_id}
              className="bg-white rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
            >
              <div className="p-5 sm:p-6 space-y-4">
                {/* Badges Row */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-bold border uppercase tracking-wider ${getStatusBadgeStyle(
                      caseItem.status
                    )}`}
                  >
                    {t(`cases.status${caseItem.status.charAt(0).toUpperCase() + caseItem.status.slice(1)}`, caseItem.status)}
                  </span>
                  {caseItem.legal_domain && (
                    <span className="inline-flex items-center space-x-1 text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold truncate max-w-[150px]">
                      <Tag className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className="truncate">{caseItem.legal_domain}</span>
                    </span>
                  )}
                </div>

                {/* Case Title */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#0F294A] group-hover:text-blue-700 transition-colors line-clamp-2">
                    {caseItem.case_title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                    {caseItem.case_description || (
                      <span className="italic text-slate-400">
                        {t('common.noDescription', 'No description provided')}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {caseItem.created_at
                      ? new Date(caseItem.created_at).toLocaleDateString()
                      : '—'}
                  </span>
                </div>

                <Link
                  to={`/citizen/cases/${caseItem.case_id}`}
                  className="inline-flex items-center space-x-1 font-bold text-blue-700 hover:text-blue-800 transition-colors"
                >
                  <span>{t('cases.viewDetails', 'View Case Details')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. Multi-Document Chronology Information Box */}
      <section className="bg-slate-50 rounded-2xl border border-slate-200 p-6 sm:p-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3 max-w-2xl">
            <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-800">
                {t('cases.ownershipTitle', 'Case Ownership Isolation')}
              </h4>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {t(
                  'cases.ownershipDesc',
                  'Case records in PostgreSQL are strictly tied to your account ID. Case-level RAG questions query only the documents mapped to your authenticated cases.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs text-slate-500 font-medium">
            <FileText className="w-4 h-4 text-slate-400" />
            <span>PostgreSQL `legal_cases` & `case_documents`</span>
          </div>
        </div>
      </section>

      {/* 5. Create Case Modal Dialog */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-300 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <FolderOpen className="w-5 h-5 text-blue-300" />
                <h3 className="text-base font-bold">
                  {t('cases.modalCreateTitle', 'Create New Case Dossier')}
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-300 hover:text-white transition-colors"
                disabled={createMutation.isPending}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              {validationError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Title Field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldTitle', 'Case Title')}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t(
                    'cases.fieldTitlePlaceholder',
                    'e.g. Consumer Complaint - Defective Product'
                  )}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>

              {/* Legal Domain */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldDomain', 'Legal Domain')}
                </label>
                <select
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                >
                  <option value="">
                    {t('cases.fieldDomainSelect', 'Select a legal domain (Optional)')}
                  </option>
                  <option value="Consumer Protection">
                    {t('cases.domainConsumer', 'Consumer Protection')}
                  </option>
                  <option value="Property & Land">
                    {t('cases.domainProperty', 'Property & Land')}
                  </option>
                  <option value="Family & Matrimonial">
                    {t('cases.domainFamily', 'Family & Matrimonial')}
                  </option>
                  <option value="Labour & Employment">
                    {t('cases.domainLabour', 'Labour & Employment')}
                  </option>
                  <option value="Civil Dispute">
                    {t('cases.domainCivil', 'Civil Dispute')}
                  </option>
                  <option value="Criminal & Police">
                    {t('cases.domainCriminal', 'Criminal & Police')}
                  </option>
                  <option value="Commercial & Contracts">
                    {t('cases.domainCommercial', 'Commercial & Contracts')}
                  </option>
                  <option value="Other Legal Matter">
                    {t('cases.domainOther', 'Other Legal Matter')}
                  </option>
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldDescription', 'Case Description')}
                </label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder={t(
                    'cases.fieldDescriptionPlaceholder',
                    'Briefly summarize the background, dispute timeline, or parties involved...'
                  )}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 resize-none"
                />
              </div>

              {/* Buttons */}
              <div className="pt-2 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={createMutation.isPending}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  {t('cases.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all disabled:opacity-70"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('cases.creating', 'Creating...')}</span>
                    </>
                  ) : (
                    <span>{t('cases.createCaseSubmit', 'Create Case Dossier')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
