import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Calendar,
  Scale,
  CheckCircle2,
  HelpCircle,
  Building2,
  ShieldAlert,
  ArrowRightCircle,
  RotateCw,
  BookOpen,
  Zap,
  Globe
} from 'lucide-react';
import { NoticeAnalysisResponse, NoticeRelatedDocument } from '../../types';
import { DocumentCitationTarget, MarkdownRenderer } from '../common';
import { TextToSpeechControls } from '../voice';

interface NoticeAnalysisViewProps {
  analysisData: NoticeAnalysisResponse;
  onReanalyze?: () => void;
  isAnalyzing?: boolean;
  selectedLanguage?: string;
  relatedDocuments?: NoticeRelatedDocument[];
}

interface ParsedSection {
  index: number;
  title: string;
  content: string;
}

const LANGUAGE_LABELS: Record<string, { native: string; english: string }> = {
  kn: { native: 'ಕನ್ನಡ', english: 'Kannada' },
  hi: { native: 'हिन्दी', english: 'Hindi' },
  en: { native: 'English', english: 'English' },
};

const FALLBACK_OVERVIEW_TITLES: Record<string, string> = {
  en: 'Notice Analysis',
  kn: 'ನೋಟಿಸ್ ವಿಶ್ಲೇಷಣೆ',
  hi: 'नोटिस विश्लेषण',
};

const SECTION_LABEL_BY_EXPLANATION_LANG: Record<string, string> = {
  en: 'Section',
  kn: 'ಭಾಗ',
  hi: 'भाग',
};

function normalizeNoticeLangCode(lang?: string): 'kn' | 'hi' | 'en' {
  if (!lang) return 'kn';
  const lower = lang.trim().toLowerCase();
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('kn')) return 'kn';
  return 'kn';
}

/**
 * Parses JANTA-AI structured legal notice analysis text into individual sections.
 * Robustly matches numbered headers across Kannada, Hindi, and English:
 * e.g., "1. ನೋಟಿಸ್ ಅವಲೋಕನ", "### 4. ಪ್ರಮುಖ ದಿನಾಂಕಗಳು", "**5. Legal Provisions**", etc.
 */
function parseAnalysisSections(rawText: string, langKey: string = 'en'): ParsedSection[] {
  if (!rawText) return [];

  // Match numbered sections:
  // "1. Notice Overview", "### 1. Notice Overview", "**1. Notice Overview**", "### **1. Overview**", "1) Notice Overview", etc.
  const sectionHeaderRegex = /(?:^|\n)(?:#{1,6}\s*)?(?:\*\*)?(\d+)[\.\)]\s+([^\n*#]+?)(?:\*\*)?(?:\n|$)/g;

  const matches: { index: number; title: string; startIndex: number; headerLength: number }[] = [];
  let match: RegExpExecArray | null;

  while ((match = sectionHeaderRegex.exec(rawText)) !== null) {
    const secNum = parseInt(match[1], 10);
    const secTitle = match[2].trim().replace(/^[:\s*]+|[:\s*]+$/g, '').trim();
    matches.push({
      index: secNum,
      title: secTitle,
      startIndex: match.index,
      headerLength: match[0].length,
    });
  }

  if (matches.length === 0) {
    // If no numbered headers matched, treat the whole text as single overview
    return [
      {
        index: 1,
        title: FALLBACK_OVERVIEW_TITLES[langKey] || FALLBACK_OVERVIEW_TITLES.en,
        content: rawText.trim(),
      },
    ];
  }

  const sections: ParsedSection[] = [];
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const contentStart = current.startIndex + current.headerLength;
    const nextStart = i + 1 < matches.length ? matches[i + 1].startIndex : rawText.length;
    const content = rawText
      .slice(contentStart, nextStart)
      .trim()
      .replace(/\n\s*-{3,}\s*$/, '')
      .trim();

    sections.push({
      index: current.index,
      title: current.title,
      content,
    });
  }

  return sections;
}

/**
 * Returns distinct civic styling & icons for each numbered section.
 * Prioritizes section index (1-9) for 100% multilingual consistency across kn, hi, and en.
 */
function getSectionStyle(title: string, index: number) {
  // 1. Direct section index matching (Standard 9-part JANTA-AI notice explanation structure)
  switch (index) {
    case 1:
      // Notice Overview
      return {
        icon: FileText,
        bg: 'bg-white border-slate-300',
        badge: 'bg-slate-100 text-slate-800 border-slate-300',
        iconBg: 'bg-[#0F294A] text-white',
        accentColor: 'text-[#0F294A]',
      };
    case 2:
      // Issuing Authority
      return {
        icon: Building2,
        bg: 'bg-slate-50 border-slate-300',
        badge: 'bg-slate-200 text-slate-800 border-slate-300',
        iconBg: 'bg-slate-700 text-white',
        accentColor: 'text-slate-900',
      };
    case 3:
      // Why You Received This Notice
      return {
        icon: HelpCircle,
        bg: 'bg-sky-50/60 border-sky-200',
        badge: 'bg-sky-100 text-sky-900 border-sky-300',
        iconBg: 'bg-sky-700 text-white',
        accentColor: 'text-sky-950',
      };
    case 4:
      // Important Dates and Deadlines
      return {
        icon: Calendar,
        bg: 'bg-amber-50/70 border-amber-300',
        badge: 'bg-amber-100 text-amber-900 border-amber-300',
        iconBg: 'bg-amber-600 text-white',
        accentColor: 'text-amber-900',
      };
    case 5:
      // Legal Provisions Mentioned
      return {
        icon: Scale,
        bg: 'bg-indigo-50/60 border-indigo-200',
        badge: 'bg-indigo-100 text-indigo-900 border-indigo-300',
        iconBg: 'bg-indigo-700 text-white',
        accentColor: 'text-indigo-950',
      };
    case 6:
      // Explanation in Simple Language
      return {
        icon: BookOpen,
        bg: 'bg-teal-50/60 border-teal-200',
        badge: 'bg-teal-100 text-teal-900 border-teal-300',
        iconBg: 'bg-teal-700 text-white',
        accentColor: 'text-teal-950',
      };
    case 7:
      // Possible Next Steps
      return {
        icon: ArrowRightCircle,
        bg: 'bg-emerald-50/60 border-emerald-300',
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        iconBg: 'bg-emerald-700 text-white',
        accentColor: 'text-emerald-950',
      };
    case 8:
      // Important Missing Information
      return {
        icon: HelpCircle,
        bg: 'bg-rose-50/50 border-rose-200',
        badge: 'bg-rose-100 text-rose-900 border-rose-300',
        iconBg: 'bg-rose-600 text-white',
        accentColor: 'text-rose-950',
      };
    case 9:
      // Legal Disclaimer
      return {
        icon: ShieldAlert,
        bg: 'bg-slate-100 border-slate-300',
        badge: 'bg-slate-200 text-slate-700 border-slate-300',
        iconBg: 'bg-slate-600 text-white',
        accentColor: 'text-slate-800',
      };
  }

  // 2. Multilingual Keyword Fallback if index > 9 or unindexed
  const lower = title.toLowerCase();
  if (lower.includes('date') || lower.includes('deadline') || lower.includes('ದಿನಾಂಕ') || lower.includes('तिथि')) {
    return {
      icon: Calendar,
      bg: 'bg-amber-50/70 border-amber-300',
      badge: 'bg-amber-100 text-amber-900 border-amber-300',
      iconBg: 'bg-amber-600 text-white',
      accentColor: 'text-amber-900',
    };
  }
  if (lower.includes('provision') || lower.includes('law') || lower.includes('section') || lower.includes('ಕಲಂ') || lower.includes('धारा')) {
    return {
      icon: Scale,
      bg: 'bg-indigo-50/60 border-indigo-200',
      badge: 'bg-indigo-100 text-indigo-900 border-indigo-300',
      iconBg: 'bg-indigo-700 text-white',
      accentColor: 'text-indigo-950',
    };
  }
  if (lower.includes('step') || lower.includes('action') || lower.includes('ಕ್ರಮ') || lower.includes('कदम')) {
    return {
      icon: ArrowRightCircle,
      bg: 'bg-emerald-50/60 border-emerald-300',
      badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      iconBg: 'bg-emerald-700 text-white',
      accentColor: 'text-emerald-950',
    };
  }
  if (lower.includes('authority') || lower.includes('issuing') || lower.includes('ಪ್ರಾಧಿಕಾರ') || lower.includes('प्राधिकरण')) {
    return {
      icon: Building2,
      bg: 'bg-slate-50 border-slate-300',
      badge: 'bg-slate-200 text-slate-800 border-slate-300',
      iconBg: 'bg-slate-700 text-white',
      accentColor: 'text-slate-900',
    };
  }
  if (lower.includes('missing') || lower.includes('unverified') || lower.includes('ಮಾಹಿತಿ') || lower.includes('अनुपलब्ध')) {
    return {
      icon: HelpCircle,
      bg: 'bg-rose-50/50 border-rose-200',
      badge: 'bg-rose-100 text-rose-900 border-rose-300',
      iconBg: 'bg-rose-600 text-white',
      accentColor: 'text-rose-950',
    };
  }
  if (lower.includes('disclaimer') || lower.includes('ಹಕ್ಕುತ್ಯಾಗ') || lower.includes('अस्वीकरण')) {
    return {
      icon: ShieldAlert,
      bg: 'bg-slate-100 border-slate-300',
      badge: 'bg-slate-200 text-slate-700 border-slate-300',
      iconBg: 'bg-slate-600 text-white',
      accentColor: 'text-slate-800',
    };
  }
  if (lower.includes('explanation') || lower.includes('simple') || lower.includes('ವಿವರಣೆ') || lower.includes('व्याख्या')) {
    return {
      icon: BookOpen,
      bg: 'bg-teal-50/60 border-teal-200',
      badge: 'bg-teal-100 text-teal-900 border-teal-300',
      iconBg: 'bg-teal-700 text-white',
      accentColor: 'text-teal-950',
    };
  }

  // Default / Overview
  return {
    icon: FileText,
    bg: 'bg-white border-slate-200',
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    iconBg: 'bg-[#0F294A] text-white',
    accentColor: 'text-[#0F294A]',
  };
}

export const NoticeAnalysisView: React.FC<NoticeAnalysisViewProps> = ({
  analysisData,
  onReanalyze,
  isAnalyzing = false,
  selectedLanguage,
  relatedDocuments,
}) => {
  const { t } = useTranslation();
  const langKey = normalizeNoticeLangCode(selectedLanguage || analysisData.language);
  const parsedSections = parseAnalysisSections(analysisData.analysis, langKey);
  const sectionBadgeWord =
    SECTION_LABEL_BY_EXPLANATION_LANG[langKey] || SECTION_LABEL_BY_EXPLANATION_LANG.en;

  const langLabel = LANGUAGE_LABELS[langKey] || { native: langKey.toUpperCase(), english: langKey.toUpperCase() };

  const documentCitations: DocumentCitationTarget[] = [
    {
      noticeId: analysisData.notice_id,
      fileName: analysisData.file_name,
    },
    ...(relatedDocuments || analysisData.related_documents || []).map((doc) => ({
      noticeId: doc.notice_id,
      fileName: doc.file_name,
      documentRole: doc.document_role || undefined,
    })),
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Official Civic Legal Disclaimer Banner */}
      <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-start space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-amber-950">
              {t('notices.disclaimerTitle', 'Important Civic Legal Information')}
            </h3>
            <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
              {t(
                'notices.disclaimerBody',
                'This explanation is generated by AI to help you understand your notice in simple language. It is for informational purposes and does not constitute professional legal advice. For formal legal proceedings, court replies, or official actions, please consult a verified advocate.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Header & Re-analyze Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('notices.analysisReady', 'Analysis Ready')}</span>
            </div>

            {/* Explanation Language Badge */}
            <div className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold">
              <Globe className="w-3.5 h-3.5 text-slate-600" />
              <span>{langLabel.native}</span>
              <span className="text-slate-500 font-normal">({langLabel.english})</span>
            </div>

            {/* Instant Cache Indicator */}
            {analysisData.cached && (
              <div
                title={t('notices.cachedBadgeTooltip', 'Loaded instantly from secure server cache')}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
                <span>{t('notices.cachedBadge', 'Instant Cache')}</span>
              </div>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294A]">
            {t(
              'notices.analysisTitle',
              'Notice Understanding & Plain-Language Summary'
            )}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {analysisData.file_name}
          </p>
        </div>

        {onReanalyze && (
          <button
            onClick={onReanalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center space-x-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition-colors self-start sm:self-auto disabled:opacity-60"
          >
            <RotateCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
            <span>
              {isAnalyzing
                ? t('notices.regenerating', { language: langLabel.native, defaultValue: 'Regenerating...' })
                : t('notices.regenerateExplanation', 'Regenerate Explanation')}
            </span>
          </button>
        )}
      </div>

      {/* Text-to-Speech Controls for AI Notice Explanation */}
      <div className="bg-white border border-indigo-100 rounded-2xl px-4 py-3 shadow-2xs">
        <TextToSpeechControls
          itemId={`notice-${analysisData.notice_id}-${langKey}`}
          text={analysisData.analysis || ''}
          hintLang={analysisData.language || langKey}
        />
      </div>

      {/* 3. Parsed Sections List */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6">
        {parsedSections.map((sec) => {
          const style = getSectionStyle(sec.title, sec.index);
          const IconComponent = style.icon;
          const handleScrollToSources =
            analysisData.sources && analysisData.sources.length > 0
              ? () => {
                  document
                    .getElementById('notice-legal-sources')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              : undefined;

          return (
            <div
              key={sec.index}
              className={`min-w-0 rounded-2xl border-2 ${style.bg} p-5 sm:p-7 shadow-xs space-y-3 transition-all`}
            >
              <div className="flex items-center space-x-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}
                >
                  <IconComponent className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${style.badge}`}
                  >
                    {sectionBadgeWord} {sec.index}
                  </span>
                  <h3
                    className={`text-base sm:text-lg font-extrabold mt-1 break-words ${style.accentColor}`}
                  >
                    {sec.title}
                  </h3>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/60 min-w-0">
                <MarkdownRenderer
                  content={sec.content}
                  documentCitations={documentCitations}
                  onLegalSourceClick={handleScrollToSources}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Verified Legal Sources Section */}
      {analysisData.sources && analysisData.sources.length > 0 && (
        <div
          id="notice-legal-sources"
          className="bg-white rounded-2xl border-2 border-indigo-200 p-6 sm:p-8 shadow-xs space-y-4"
        >
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F294A]">
                {t(
                  'notices.legalSourcesTitle',
                  'Verified Legal Sources & Indian Statutes'
                )}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {t(
                  'notices.legalSourcesDesc',
                  'Clauses referenced in this notice were matched against trusted legal knowledge:'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {analysisData.sources.map((src, i) => (
              <div
                key={i}
                className="bg-slate-50 border border-slate-300 rounded-xl p-4 space-y-2 hover:border-indigo-400 transition-colors"
              >
                <div className="text-xs font-bold text-indigo-900 flex items-center justify-between">
                  <span className="truncate">{src.document_title}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="inline-block bg-indigo-100 text-indigo-900 border border-indigo-300 text-xs font-bold px-2.5 py-0.5 rounded">
                    {t('notices.section', 'Section')} {src.section_number}
                  </span>
                  {src.page_number && (
                    <span className="inline-block bg-slate-200 text-slate-800 text-xs font-medium px-2 py-0.5 rounded">
                      {t('notices.page', 'Page')} {src.page_number}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
