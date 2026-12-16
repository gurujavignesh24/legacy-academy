import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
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

const STORAGE_KEY = 'legacy_auth_user';

// Temporary Phase 4 UI preview accounts (replaced by real PostgreSQL + JWT API in Phase 7)
const PREVIEW_ACCOUNTS: Array<{
  email: string;
  phone: string;
  password: string;
  user: AuthUser;
}> = [
  {
    email: 'admin@legacy.com',
    phone: '9999999999',
    password: 'Admin@123',
    user: {
      id: 'usr-admin-01',
      fullName: 'Sensei G. Vignesh',
      email: 'admin@legacy.com',
      phone: '9999999999',
      role: 'ADMIN',
    },
  },
  {
    email: 'parent@legacy.com',
    phone: '9876543210',
    password: 'Parent@123',
    user: {
      id: 'usr-parent-01',
      fullName: 'Ramesh Kumar',
      email: 'parent@legacy.com',
      phone: '9876543210',
      role: 'PARENT',
      children: [
        {
          id: 'stu-001',
          studentCode: 'LEG-2026-001',
          fullName: 'Aarav Kumar',
          beltLevel: 'Yellow Belt',
          batchName: 'Evening Batch A',
          batchTiming: '6:00 PM – 7:00 PM',
          status: 'ACTIVE',
        },
        {
          id: 'stu-002',
          studentCode: 'LEG-2026-002',
          fullName: 'Ananya Kumar',
          beltLevel: 'White Belt',
          batchName: 'Evening Batch B',
          batchTiming: '7:00 PM – 8:00 PM',
          status: 'ACTIVE',
        },
      ],
    },
  },
];

function loadStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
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

  const selectedChild =
    user?.children?.find((child) => child.id === selectedChildId) ??
    user?.children?.[0] ??
    null;

  const login = async (credentials: LoginCredentials): Promise<LoginResult> => {
    const normalizedId = credentials.identifier.trim().toLowerCase();
    const matched = PREVIEW_ACCOUNTS.find(
      (acc) =>
        (acc.email.toLowerCase() === normalizedId ||
          acc.phone === credentials.identifier.trim()) &&
        acc.password === credentials.password
    );

    if (!matched) {
      return {
        success: false,
        error: 'Invalid email/mobile number or password. Please try again.',
      };
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(matched.user));
    setUser(matched.user);
    setSelectedChildId(matched.user.children?.[0]?.id ?? null);

    return {
      success: true,
      role: matched.user.role,
    };
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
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