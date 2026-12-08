import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Scale,
  LogOut,
  LayoutDashboard,
  FileText,
  FolderOpen,
  HelpCircle,
  Users,
  User,
  UserCheck,
  ShieldCheck,
  Database,
  MessageSquare,
  Activity,
  Calendar,
  Settings,
  Inbox,
  X,
  ChevronRight,
  Shield,
  Briefcase
} from 'lucide-react';
import { useAuth } from '../../context';
import { UserRole } from '../../types';

export interface NavItemConfig {
  key: string;
  defaultLabel: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

export const CITIZEN_NAV_ITEMS: NavItemConfig[] = [
  { key: 'nav.dashboard', defaultLabel: 'Dashboard', path: '/citizen', icon: LayoutDashboard, exact: true },
  { key: 'nav.myNotices', defaultLabel: 'My Notices', path: '/citizen/notices', icon: FileText },
  { key: 'nav.myCases', defaultLabel: 'My Cases', path: '/citizen/cases', icon: FolderOpen },
  { key: 'nav.legalQA', defaultLabel: 'Legal Q&A', path: '/citizen/qa', icon: HelpCircle },
  { key: 'nav.lawyerAssistance', defaultLabel: 'Lawyer Assistance', path: '/citizen/lawyers', icon: Scale },
  { key: 'nav.myProfile', defaultLabel: 'My Profile', path: '/citizen/profile', icon: User },
];

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  { key: 'admin.dashboard', defaultLabel: 'Dashboard', path: '/admin', icon: LayoutDashboard, exact: true },
  { key: 'admin.users', defaultLabel: 'User Management', path: '/admin/users', icon: Users },
  { key: 'admin.lawyers', defaultLabel: 'Lawyer Verification', path: '/admin/lawyers', icon: UserCheck },
  { key: 'admin.kb', defaultLabel: 'Legal Knowledge Base', path: '/admin/knowledge-base', icon: Database },
  { key: 'admin.feedback', defaultLabel: 'Feedback Management', path: '/admin/feedback', icon: MessageSquare },
  { key: 'admin.system', defaultLabel: 'System Monitoring', path: '/admin/system', icon: Activity },
];

export const LAWYER_NAV_ITEMS: NavItemConfig[] = [
  { key: 'lawyer.dashboard', defaultLabel: 'Dashboard', path: '/lawyer', icon: LayoutDashboard, exact: true },
  { key: 'lawyer.profile', defaultLabel: 'Professional Profile', path: '/lawyer/profile', icon: UserCheck },
  { key: 'lawyer.verification', defaultLabel: 'Verification Status', path: '/lawyer/verification', icon: ShieldCheck },
  { key: 'lawyer.requests', defaultLabel: 'Consultation Requests', path: '/lawyer/consultations/requests', icon: Inbox },
  { key: 'lawyer.consultations', defaultLabel: 'My Consultations', path: '/lawyer/consultations', icon: Calendar },
  { key: 'lawyer.settings', defaultLabel: 'Settings', path: '/lawyer/settings', icon: Settings },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user, role, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getNavItems = (): NavItemConfig[] => {
    switch (role) {
      case 'Admin':
        return ADMIN_NAV_ITEMS;
      case 'Lawyer':
        return LAWYER_NAV_ITEMS;
      case 'Citizen':
      default:
        return CITIZEN_NAV_ITEMS;
    }
  };

  const getPortalInfo = (r: UserRole | null) => {
    switch (r) {
      case 'Admin':
        return {
          title: 'Admin Portal',
          subtitle: 'Security & Oversight',
          badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
          icon: Shield,
        };
      case 'Lawyer':
        return {
          title: 'Lawyer Portal',
          subtitle: 'Advocate Workspace',
          badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          icon: Briefcase,
        };
      case 'Citizen':
      default:
        return {
          title: t('nav.citizenPortal', 'Citizen Portal'),
          subtitle: t('nav.citizenPortalSubtitle', 'Civic Legal Empowerment'),
          badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
          icon: User,
        };
    }
  };

  const portal = getPortalInfo(role);
  const navItems = getNavItems();
  const PortalIcon = portal.icon;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-[#0A1D36] text-slate-200 flex flex-col border-r border-slate-800 shadow-xl transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Branding & Portal Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-white text-lg tracking-tight">JANTA-AI</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                {t('nav.govtLegalPlatform', 'Govt Legal Platform')}
              </p>
            </div>
          </div>

          {/* Close button on mobile */}
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Portal Badge */}
        <div className="px-5 py-3 bg-[#0D2444]/60 border-b border-slate-800/50">
          <div className="flex items-center space-x-2.5">
            <div className={`p-1.5 rounded-md border text-xs font-semibold ${portal.badgeColor}`}>
              <PortalIcon className="w-3.5 h-3.5" />
            </div>
            <div className="truncate">
              <div className="text-xs font-bold text-slate-100">{portal.title}</div>
              <div className="text-[10px] text-slate-400 truncate">{portal.subtitle}</div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1">
          <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {t('nav.navigation', 'Navigation')}
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const label = t(item.key, item.defaultLabel);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all group ${
                    isActive
                      ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center space-x-3 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </div>
                    {isActive && <ChevronRight className="w-3.5 h-3.5 text-teal-400/80 shrink-0" />}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-slate-800 bg-[#071629]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400 font-semibold text-xs shrink-0">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-100 truncate">{user?.name || 'User'}</div>
                <div className="text-[11px] text-slate-400 truncate">{user?.email || ''}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title={t('nav.signOut', 'Sign Out')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors shrink-0"
              aria-label={t('nav.signOut', 'Sign Out')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
