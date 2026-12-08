import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, LogOut, User as UserIcon, Shield, Briefcase, Scale } from 'lucide-react';
import { useAuth } from '../../context';
import { UserRole } from '../../types';
import { LanguageSelector } from '../common';

interface TopNavbarProps {
  onToggleSidebar: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ onToggleSidebar }) => {
  const { user, role, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getProfilePath = (r: UserRole | null): string => {
    switch (r) {
      case 'Admin':
        return '/admin/users';
      case 'Lawyer':
        return '/lawyer/profile';
      case 'Citizen':
      default:
        return '/citizen/profile';
    }
  };

  const getRoleBadge = (r: UserRole | null) => {
    switch (r) {
      case 'Admin':
        return (
          <span className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
            <Shield className="w-3 h-3" />
            <span>{t('nav.roleAdmin', 'Admin')}</span>
          </span>
        );
      case 'Lawyer':
        return (
          <span className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
            <Briefcase className="w-3 h-3" />
            <span>{t('nav.roleLawyer', 'Lawyer')}</span>
          </span>
        );
      case 'Citizen':
      default:
        return (
          <span className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 whitespace-nowrap">
            <UserIcon className="w-3 h-3" />
            <span>{t('nav.roleCitizen', 'Citizen')}</span>
          </span>
        );
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs w-full">
      <div className="px-1.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-1 sm:gap-2 h-16 min-w-0">
          {/* Left: Mobile Toggle & Mobile Brand */}
          <div className="flex items-center gap-1 sm:gap-3 min-w-0">
            <button
              onClick={onToggleSidebar}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
              aria-label={t('nav.openSidebar', 'Open sidebar navigation')}
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile-only logo */}
            <div className="flex items-center gap-1 sm:gap-2 lg:hidden min-w-0">
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-[#0F294A] text-teal-400 flex items-center justify-center shrink-0">
                <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <span className="font-extrabold text-[#0F294A] text-[13px] sm:text-base whitespace-nowrap">
                JANTA-AI
              </span>
            </div>

            {/* Desktop context hint */}
            <div className="hidden lg:flex items-center space-x-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">
                {t('nav.govPlatformHint', 'Government of India Civic Legal Platform')}
              </span>
              <span>•</span>
              <span>{t('nav.encryptedSession', 'Encrypted Session')}</span>
            </div>
          </div>

          {/* Right: Global Language Selector, Role Indicator, User Profile & Actions */}
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            {/* Global Language Selector (accessible across all pages & roles) */}
            <LanguageSelector variant="dropdown" />

            {/* Role indicator */}
            {getRoleBadge(role)}

            {/* User Profile Quick Link */}
            <Link
              to={getProfilePath(role)}
              className="flex items-center justify-center sm:justify-start sm:space-x-2 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[38px] sm:px-3 sm:py-1.5 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors border border-transparent hover:border-slate-200 shrink-0"
              title={t('nav.viewProfile', 'View account profile')}
              aria-label={t('nav.viewProfile', 'View account profile')}
            >
              <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-700 font-semibold text-xs shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-slate-800 truncate max-w-[130px]">
                {user?.name || t('nav.myAccount', 'My Account')}
              </span>
            </Link>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center sm:space-x-1.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[38px] sm:px-3 sm:py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-lg transition-colors shadow-2xs shrink-0"
              title={t('nav.signOut', 'Sign Out')}
              aria-label={t('nav.signOut', 'Sign Out')}
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">{t('nav.signOut', 'Sign Out')}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
