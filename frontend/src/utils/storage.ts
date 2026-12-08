import { User } from '../types';

const TOKEN_KEY = 'janta_auth_token';
const USER_KEY = 'janta_auth_user';
const LANG_KEY = 'janta_preferred_language';

export const storage = {
  getToken: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setToken: (token: string): void => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Handle storage quota or private browsing exceptions
    }
  },

  clearToken: (): void => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore
    }
  },

  getUser: (): User | null => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  },

  setUser: (user: User): void => {
    try {
      // Ensure password or hashes are never serialized
      const safeUser: User = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        preferred_language: user.preferred_language,
        created_at: user.created_at,
      };
      localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    } catch {
      // Ignore
    }
  },

  clearUser: (): void => {
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore
    }
  },

  getLanguage: (): string | null => {
    try {
      return localStorage.getItem(LANG_KEY);
    } catch {
      return null;
    }
  },

  setLanguage: (lang: string): void => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Ignore
    }
  },

  clearLanguage: (): void => {
    try {
      localStorage.removeItem(LANG_KEY);
    } catch {
      // Ignore
    }
  },

  clearAll: (): void => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore
    }
  },
};
