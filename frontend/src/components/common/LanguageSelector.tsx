import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Languages, Check, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context';
import {
  SUPPORTED_LANGUAGES,
  SupportedLanguageCode,
  normalizeLanguageCode,
} from '../../utils/i18n';

export interface LanguageSelectorProps {
  variant?: 'dropdown' | 'pills';
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'dropdown',
  className = '',
}) => {
  const { setLanguage } = useAuth();
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentCode = normalizeLanguageCode(i18n.language);
  const activeLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentCode) || SUPPORTED_LANGUAGES[0];

  const handleSelect = async (code: SupportedLanguageCode) => {
    await setLanguage(code);
    setIsOpen(false);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  if (variant === 'pills') {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isActive = currentCode === lang.code;
          const isAvailable = lang.status === 'active';

          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => isAvailable && handleSelect(lang.code as SupportedLanguageCode)}
              disabled={!isAvailable}
              title={
                isAvailable
                  ? `Switch language to ${lang.name}`
                  : `${lang.name} translation support is under preparation`
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                isActive
                  ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-xs ring-2 ring-teal-500/30'
                  : isAvailable
                  ? 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 hover:border-slate-400'
                  : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
              }`}
            >
              <span>{lang.nativeName}</span>
              {!isAvailable && <span className="ml-1 text-[10px] font-normal text-slate-400">(Soon)</span>}
            </button>
          );
        })}
      </div>
    );
  }

  // Default: variant === 'dropdown'
  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        title="Select Application Language"
        className="flex items-center space-x-1 sm:space-x-1.5 px-1.5 sm:px-2.5 min-h-[44px] sm:min-h-[38px] py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors shadow-2xs focus:outline-none focus:ring-2 focus:ring-teal-600"
      >
        <Languages className="w-4 h-4 text-teal-700 shrink-0" />
        <span className="font-semibold text-slate-900 whitespace-nowrap">{activeLang.nativeName}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white shadow-xl border border-slate-200 py-1.5 z-50 focus:outline-none animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 mb-1">
            Choose Language
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isActive = currentCode === lang.code;
            const isAvailable = lang.status === 'active';

            return (
              <button
                key={lang.code}
                type="button"
                disabled={!isAvailable}
                onClick={() => isAvailable && handleSelect(lang.code as SupportedLanguageCode)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-900 font-bold'
                    : isAvailable
                    ? 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    : 'text-slate-400 bg-slate-50/50 cursor-not-allowed'
                }`}
              >
                <div className="flex flex-col">
                  <span className="font-semibold">{lang.nativeName}</span>
                  <span className="text-[10px] text-slate-500">
                    {lang.name}
                    {!isAvailable && ' • Coming Soon'}
                  </span>
                </div>
                {isActive && <Check className="w-4 h-4 text-teal-700 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
