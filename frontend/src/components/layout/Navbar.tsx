import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Scale, LogOut, User as UserIcon, Shield, Briefcase } from 'lucide-react';
import { useAuth } from '../../context';
import { UserRole } from '../../types';

export const Navbar: React.FC = () => {
  const { user, role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getRoleDestination = (userRole: UserRole): string => {
    switch (userRole) {
      case 'Admin':
        return '/admin';
      case 'Lawyer':
        return '/lawyer';
      case 'Citizen':
      default:
        return '/citizen';
    }
  };

  const getRoleBadge = (userRole: UserRole) => {
    switch (userRole) {
      case 'Admin':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            <Shield className="w-3 h-3" />
            <span>Admin</span>
          </span>
        );
      case 'Lawyer':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <Briefcase className="w-3 h-3" />
            <span>Lawyer</span>
          </span>
        );
      case 'Citizen':
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/30">
            <UserIcon className="w-3 h-3" />
            <span>Citizen</span>
          </span>
        );
    }
  };

  return (
    <header className="bg-[#0F294A] text-white border-b border-slate-700/50 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Title */}
          <Link to="/" className="flex items-center space-x-3 hover:opacity-95 transition-opacity">
            <div className="w-10 h-10 rounded-lg bg-teal-600/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xl font-bold tracking-tight text-white">JANTA-AI</span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Government Legal Platform
                </span>
              </div>
              <p className="text-xs text-slate-300 hidden sm:block">
                Voice-Driven Multilingual Legal Notice Understanding
              </p>
            </div>
          </Link>

          {/* Right Action Menu */}
          <div className="flex items-center space-x-4">
            {isAuthenticated && user && role ? (
              <div className="flex items-center space-x-4">
                <Link
                  to={getRoleDestination(role)}
                  className="flex items-center space-x-2 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 text-sm transition-colors"
                >
                  <span className="text-slate-200 font-medium truncate max-w-[140px] sm:max-w-[200px]">
                    {user.name}
                  </span>
                  {getRoleBadge(role)}
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="flex items-center space-x-1.5 text-xs text-slate-300 hover:text-white bg-slate-800/50 hover:bg-slate-700/60 px-3 py-1.5 rounded-md border border-slate-700 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="text-xs sm:text-sm font-medium text-slate-200 hover:text-white px-3 py-1.5 rounded-md hover:bg-slate-800 transition-colors"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="text-xs sm:text-sm font-medium text-white bg-teal-600 hover:bg-teal-500 px-3.5 py-1.5 rounded-md transition-colors shadow-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
