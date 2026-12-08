import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import { getProfileApi, loginApi, registerApi, updateProfileApi } from '../api';
import {
  LoginCredentials,
  RegisterData,
  User,
  UserRole
} from '../types';
import { storage } from '../utils/storage';
import i18n, { normalizeLanguageCode, SupportedLanguageCode } from '../utils/i18n';

interface AuthContextType {
  user: User | null;
  token: string | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<User>;
  register: (data: RegisterData) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  setLanguage: (code: SupportedLanguageCode) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => storage.getToken());
  const [user, setUser] = useState<User | null>(() => storage.getUser());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Authoritative role derived from verified backend user state
  const role: UserRole | null = user?.role || null;
  const isAuthenticated: boolean = !!token && !!user;

  /**
   * Clears local authentication state and storage.
   * Note: The FastAPI backend uses stateless JWT authentication,
   * so clearing the locally held token terminates the active session.
   */
  const logout = useCallback(() => {
    storage.clearAll();
    setToken(null);
    setUser(null);
  }, []);

  /**
   * Refreshes the user profile directly from PostgreSQL (GET /users/me).
   * Ensures the client always holds the authoritative database role and preferences.
   */
  const refreshProfile = useCallback(async () => {
    const currentToken = storage.getToken();
    if (!currentToken) {
      logout();
      return;
    }

    try {
      const { user: backendUser } = await getProfileApi();
      setUser(backendUser);
      storage.setUser(backendUser);

      if (backendUser.preferred_language) {
        const langToUse = normalizeLanguageCode(backendUser.preferred_language);
        await i18n.changeLanguage(langToUse);
        storage.setLanguage(langToUse);
      }
    } catch {
      // If token is expired or invalid, clear session
      logout();
    }
  }, [logout]);

  /**
   * Changes the active language across i18next runtime, localStorage,
   * React AuthContext state, and PostgreSQL user profile.
   */
  const setLanguage = useCallback(
    async (code: SupportedLanguageCode) => {
      const normalized = normalizeLanguageCode(code);

      // 1. Update i18next runtime immediately
      await i18n.changeLanguage(normalized);

      // 2. Persist code in localStorage
      storage.setLanguage(normalized);

      // 3. If authenticated, update user object and call backend PUT /users/me
      if (user) {
        const updatedUser: User = {
          ...user,
          preferred_language: normalized,
        };
        setUser(updatedUser);
        storage.setUser(updatedUser);

        try {
          await updateProfileApi({ preferred_language: normalized });
        } catch (err) {
          // Gracefully log warning; user interface remains active in the selected language
          console.warn('Failed to persist language preference to backend profile:', err);
        }
      }
    },
    [user]
  );

  /**
   * Initialize Session on application load.
   * Validates saved token against the backend before granting access.
   * Restores user's preferred language from the authenticated profile.
   */
  useEffect(() => {
    const initSession = async () => {
      const savedToken = storage.getToken();
      if (!savedToken) {
        const localLang = storage.getLanguage();
        if (localLang) {
          await i18n.changeLanguage(normalizeLanguageCode(localLang));
        }
        setIsLoading(false);
        return;
      }

      try {
        const { user: verifiedUser } = await getProfileApi();
        setToken(savedToken);
        setUser(verifiedUser);
        storage.setUser(verifiedUser);

        // Authenticated database profile is authoritative; fallback to localStorage
        const langToUse = normalizeLanguageCode(
          verifiedUser.preferred_language || storage.getLanguage()
        );
        await i18n.changeLanguage(langToUse);
        storage.setLanguage(langToUse);
      } catch {
        // Token was invalid or expired
        logout();
      } finally {
        setIsLoading(false);
      }
    };

    initSession();
  }, [logout]);

  /**
   * Authenticates user with email and password.
   * Restores language preference from the database profile.
   */
  const login = async (credentials: LoginCredentials): Promise<User> => {
    const authData = await loginApi(credentials);

    // Save token securely to storage
    storage.setToken(authData.access_token);
    setToken(authData.access_token);

    // Fetch authoritative profile directly from backend
    const { user: verifiedUser } = await getProfileApi();
    storage.setUser(verifiedUser);
    setUser(verifiedUser);

    // Restore user's saved language preference from DB profile
    const langToUse = normalizeLanguageCode(
      verifiedUser.preferred_language || storage.getLanguage()
    );
    await i18n.changeLanguage(langToUse);
    storage.setLanguage(langToUse);

    return verifiedUser;
  };

  /**
   * Registers a new Citizen account.
   */
  const register = async (data: RegisterData): Promise<User> => {
    const response = await registerApi(data);
    return response.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
        setLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
