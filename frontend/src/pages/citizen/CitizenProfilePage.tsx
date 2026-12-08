import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User, Lock, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { useAuth } from '../../context';
import { updateProfileApi, getErrorMessage } from '../../api';
import { normalizeLanguageCode, SupportedLanguageCode } from '../../utils/i18n';

export const CitizenProfilePage: React.FC = () => {
  const { user, refreshProfile, setLanguage: setAuthLanguage } = useAuth();
  const { t } = useTranslation();

  const [name, setName] = useState(user?.name || '');
  const [language, setLanguage] = useState(user?.preferred_language || 'Kannada');
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setErrorMessage(t('profile.errorNameShort', 'Full name must be at least 2 characters long.'));
      return;
    }

    setIsSaving(true);
    try {
      const normalizedLang = normalizeLanguageCode(language);
      await updateProfileApi({
        name: trimmedName,
        preferred_language: normalizedLang,
      });

      // Update global application language
      await setAuthLanguage(normalizedLang as SupportedLanguageCode);
      await refreshProfile();
      setSuccessMessage(t('profile.successUpdate', 'Profile updated successfully.'));
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, t('profile.errorUpdate', 'Failed to update profile.')));
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return t('profile.notAvailable', 'Not available');
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex items-center space-x-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F294A]">
              {t('profile.title', 'Citizen Profile & Settings')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                'profile.subtitle',
                'Manage your personal credentials, communication preferences, and account security.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm flex items-center space-x-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center space-x-2 shadow-xs">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span className="font-medium">{errorMessage}</span>
        </div>
      )}

      {/* Profile Form */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <h2 className="text-base font-bold text-[#0F294A] mb-4">
          {t('profile.accountInfo', 'Account Information')}
        </h2>

        <form onSubmit={handleUpdate} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Full Name (Editable) */}
            <div>
              <label htmlFor="name" className="block text-xs font-semibold text-slate-700 mb-1">
                {t('profile.fullName', 'Full Name')}
              </label>
              <div className="relative">
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-colors"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {t('profile.fullNameDesc', 'Your legal name for document identification.')}
              </p>
            </div>

            {/* Preferred Language (Editable) */}
            <div>
              <label htmlFor="language" className="block text-xs font-semibold text-slate-700 mb-1">
                {t('profile.prefLanguage', 'Preferred Regional Language')}
              </label>
              <div className="relative">
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-colors bg-white font-medium"
                >
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="en">English</option>
                  <option value="te" disabled>తెలుగు (Telugu - Coming Soon)</option>
                  <option value="ta" disabled>தமிழ் (Tamil - Coming Soon)</option>
                </select>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {t('profile.prefLanguageDesc', 'Notice summaries and voice audio will use this language.')}
              </p>
            </div>

            {/* Registered Email (Protected/Read-only) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center justify-between">
                <span>{t('profile.regEmail', 'Registered Email Address')}</span>
                <span className="flex items-center text-[10px] text-slate-400">
                  <Lock className="w-3 h-3 mr-1" />
                  {t('profile.readOnly', 'Read-only')}
                </span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {t('profile.regEmailDesc', 'Unique authentication credential (immutable).')}
              </p>
            </div>

            {/* System Role (Protected/Read-only) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center justify-between">
                <span>{t('profile.systemRole', 'System Role')}</span>
                <span className="flex items-center text-[10px] text-slate-400">
                  <Lock className="w-3 h-3 mr-1" />
                  {t('profile.readOnly', 'Read-only')}
                </span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={user?.role || 'Citizen'}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-slate-50 text-teal-700 font-semibold cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {t('profile.systemRoleDesc', 'Governed by backend Role-Based Access Control (RBAC).')}
              </p>
            </div>

            {/* User Account ID (Protected/Read-only) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center justify-between">
                <span>{t('profile.accountId', 'Account ID')}</span>
                <span className="flex items-center text-[10px] text-slate-400">
                  <Lock className="w-3 h-3 mr-1" />
                  {t('profile.readOnly', 'Read-only')}
                </span>
              </label>
              <input
                type="text"
                value={user?.id ? `UID-${user.id}` : ''}
                disabled
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-slate-50 text-slate-500 font-mono cursor-not-allowed"
              />
            </div>

            {/* Registration Date (Protected/Read-only) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center justify-between">
                <span>{t('profile.accountCreated', 'Account Created')}</span>
                <span className="flex items-center text-[10px] text-slate-400">
                  <Lock className="w-3 h-3 mr-1" />
                  {t('profile.readOnly', 'Read-only')}
                </span>
              </label>
              <input
                type="text"
                value={formatDate(user?.created_at)}
                disabled
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center space-x-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-xs disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? t('profile.saving', 'Saving...') : t('profile.saveChanges', 'Save Profile Changes')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
