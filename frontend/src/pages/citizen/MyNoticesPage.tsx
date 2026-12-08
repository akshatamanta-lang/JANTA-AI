import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Upload,
  Sparkles,
  Calendar,
  AlertTriangle,
  Loader2,
  FileCheck2,
  ArrowRight,
  RotateCw,
  Plus,
  ShieldCheck,
  Search
} from 'lucide-react';
import { getNoticesApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import { NoticeUploadCard } from '../../components/legal';

export const MyNoticesPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [showUpload, setShowUpload] = useState<boolean>(
    searchParams.get('action') === 'upload'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (searchParams.get('action') === 'upload') {
      setShowUpload(true);
    }
  }, [searchParams]);

  // Query notices from real backend API
  const {
    data: notices,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['notices'],
    queryFn: getNoticesApi,
  });

  const handleUploadSuccess = (newNoticeId: number) => {
    refetch();
    // Navigate directly to the newly uploaded notice for immediate understanding
    navigate(`/citizen/notices/${newNoticeId}?tab=analysis`);
  };

  const filteredNotices = (notices || []).filter((notice) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      notice.file_name.toLowerCase().includes(query) ||
      (notice.extracted_text_preview &&
        notice.extracted_text_preview.toLowerCase().includes(query))
    );
  });

  const totalCount = notices?.length || 0;
  const readyCount =
    notices?.filter((n) => Boolean(n.extracted_text_preview)).length || 0;

  return (
    <div className="space-y-6 sm:space-y-8 max-w-6xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold uppercase tracking-wide">
              <FileText className="w-3.5 h-3.5" />
              <span>{t('notices.repositoryBadge', 'Notice Repository')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
              {t('notices.pageTitle', 'My Legal Notices')}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 max-w-2xl leading-relaxed">
              {t(
                'notices.pageSubtitle',
                'Upload, manage, and understand legal notices served to you in simple everyday words.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => {
                setShowUpload(!showUpload);
                if (searchParams.get('action') === 'upload') {
                  searchParams.delete('action');
                  setSearchParams(searchParams);
                }
              }}
              className="inline-flex items-center space-x-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold px-5 py-3 rounded-xl shadow-xs transition-colors"
            >
              {showUpload ? (
                <>
                  <FileText className="w-4 h-4" />
                  <span>{t('notices.allNotices', 'View Notices')}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>{t('notices.uploadNotice', 'Upload a Notice')}</span>
                </>
              )}
            </button>

            <button
              onClick={() => refetch()}
              disabled={isFetching}
              title={t('notices.refreshList', 'Refresh List')}
              className="p-3 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl transition-colors disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 2. Repository Stats */}
        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-xs font-semibold text-slate-600 block">
              {t('notices.totalNotices', 'Total Notices')}
            </span>
            <span className="text-2xl font-extrabold text-[#0F294A]">
              {totalCount}
            </span>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <span className="text-xs font-semibold text-emerald-800 block">
              {t('notices.readableNotices', 'Ready to Analyze')}
            </span>
            <span className="text-2xl font-extrabold text-emerald-900">
              {readyCount}
            </span>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-teal-50 border border-teal-200 rounded-xl p-3.5 flex items-center space-x-2 text-xs font-medium text-teal-900">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
            <span>{t('notices.protectedBadge', 'Encrypted & Protected under Citizen Account')}</span>
          </div>
        </div>
      </section>

      {/* 3. Conditional Upload Card */}
      {showUpload && (
        <section>
          <NoticeUploadCard
            onUploadSuccess={handleUploadSuccess}
            onCancel={() => setShowUpload(false)}
          />
        </section>
      )}

      {/* 4. Search and Filter Bar */}
      {totalCount > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('notices.searchPlaceholder', 'Search by file name or keywords...')}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          <span className="text-xs text-slate-500 self-end sm:self-center font-medium">
            {t('notices.showingNotices', {
              count: filteredNotices.length,
              total: totalCount,
              defaultValue: `Showing ${filteredNotices.length} of ${totalCount} notices`,
            })}
          </span>
        </div>
      )}

      {/* 5. Notice List / States */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4 shadow-xs">
          <Loader2 className="w-10 h-10 animate-spin text-teal-700 mx-auto" />
          <p className="text-slate-700 font-medium">
            {t('notices.loadingNotices', 'Loading your notices...')}
          </p>
        </div>
      ) : isError ? (
        <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-xl mx-auto space-y-4 shadow-xs">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">
            {t('notices.errorLoadingNotices', 'Could not load your notices.')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            {getErrorMessage(error, 'Backend connection failed.')}
          </p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-lg transition-colors"
          >
            {t('notices.refreshList', 'Try Again')}
          </button>
        </div>
      ) : totalCount === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto shadow-xs">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294A]">
              {t('notices.emptyTitle', 'No notices uploaded yet')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              {t(
                'notices.emptyDesc',
                'Upload a notice served to you by a government authority, forest officer, court, or bank to get an easy explanation.'
              )}
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => setShowUpload(true)}
              className="inline-flex items-center space-x-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold px-6 py-3.5 rounded-xl shadow-xs transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>{t('notices.uploadFirstNotice', 'Upload Your First Notice')}</span>
            </button>
          </div>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600 text-sm">
          {t('notices.noSearchResults', {
            query: searchQuery,
            defaultValue: `No notices match your search query "${searchQuery}".`,
          })}
        </div>
      ) : (
        /* Notices Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredNotices.map((notice) => {
            const hasText = Boolean(notice.extracted_text_preview);

            return (
              <div
                key={notice.id}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-teal-600/50 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Top Status & Date */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    {hasText ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                        <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{t('notices.hasTextBadge', 'Digital Text Ready')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                        <span>{t('notices.noTextBadge', 'No Computer Text')}</span>
                      </span>
                    )}

                    {notice.explanation_language && (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                        <span>
                          {notice.explanation_language === 'kn'
                            ? 'ಕನ್ನಡ'
                            : notice.explanation_language === 'hi'
                            ? 'हिन्दी'
                            : 'English'}
                        </span>
                      </span>
                    )}

                    {notice.created_at && (
                      <div className="flex items-center space-x-1 text-xs text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{notice.created_at.split(' ')[0]}</span>
                      </div>
                    )}
                  </div>

                  {/* Title & Preview */}
                  <div>
                    <h3
                      className="text-base sm:text-lg font-extrabold text-[#0F294A] break-all line-clamp-2"
                      title={notice.file_name}
                    >
                      {notice.file_name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed bg-slate-50 border border-slate-200/80 p-2.5 rounded-lg font-mono">
                      {notice.extracted_text_preview
                        ? notice.extracted_text_preview
                        : t(
                            'notices.noDigitalText',
                            'No computer-readable text could be extracted from this PDF. It may be a scanned image.'
                          )}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <Link
                    to={`/citizen/notices/${notice.id}?tab=analysis`}
                    className="flex-1 inline-flex items-center justify-center space-x-2 bg-[#0F294A] hover:bg-[#1D4573] text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-teal-300" />
                    <span>{t('notices.understandNoticeBtn', 'Understand Notice (AI)')}</span>
                  </Link>

                  <Link
                    to={`/citizen/notices/${notice.id}?tab=text`}
                    className="inline-flex items-center justify-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-xl transition-colors"
                  >
                    <span>{t('notices.viewNotice', 'View Details & Text')}</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
