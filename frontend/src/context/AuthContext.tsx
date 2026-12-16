import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import axios from 'axios';
import api, { TOKEN_STORAGE_KEY } from '../services/api';
import type {
  AuthUser,
  ChildSummary,
  LoginCredentials,
  LoginResult,
} from '../types/auth.types';

interface AuthContextType {
  user: AuthUser | null;
  selectedChild: ChildSummary | null;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<LoginResult>;
  logout: () => void;
  selectChild: (childId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = 'legacy_auth_user';

function loadStoredUser(): AuthUser | null {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => loadStoredUser());
  const [selectedChildId, setSelectedChildId] = useState<string | null>(() => {
    const saved = loadStoredUser();
    return saved?.children?.[0]?.id ?? null;
  });

  // Verify existing JWT with PostgreSQL backend on initial load
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return;

    let isMounted = true;

    api
      .get<{ success: boolean; user: AuthUser }>('/auth/me')
      .then((response) => {
        if (!isMounted) return;
        const freshUser = response.data.user;
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser));
        setUser(freshUser);
        setSelectedChildId((prev) => {
          const exists = freshUser.children?.some((c) => c.id === prev);
          return exists ? prev : (freshUser.children?.[0]?.id ?? null);
        });
      })
      .catch(() => {
        if (!isMounted) return;
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
        setUser(null);
        setSelectedChildId(null);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedChild =
    user?.children?.find((child) => child.id === selectedChildId) ??
    user?.children?.[0] ??
    null;

  const login = async (credentials: LoginCredentials): Promise<LoginResult> => {
    try {
      const response = await api.post<{
        success: boolean;
        token: string;
        user: AuthUser;
      }>('/auth/login', {
        identifier: credentials.identifier.trim(),
        password: credentials.password,
      });

      const { token, user: loggedInUser } = response.data;
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));

      setUser(loggedInUser);
      setSelectedChildId(loggedInUser.children?.[0]?.id ?? null);

      return {
        success: true,
        role: loggedInUser.role,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const serverMessage = (error.response?.data as { message?: string })
          ?.message;
        return {
          success: false,
          error:
            serverMessage ||
            'Cannot reach backend server. Make sure the backend is running on port 5000.',
        };
      }
      return {
        success: false,
        error: 'Unable to sign in. Please try again.',
      };
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
    setSelectedChildId(null);
  };

  const selectChild = (childId: string) => {
    setSelectedChildId(childId);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        selectedChild,
        isAuthenticated: Boolean(user),
        login,
        logout,
        selectChild,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}