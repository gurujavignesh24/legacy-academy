export type UserRole = 'ADMIN' | 'PARENT';

export interface ChildSummary {
  id: string;
  studentCode: string;
  fullName: string;
  beltLevel: string;
  batchName: string;
  batchTiming: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  children?: ChildSummary[];
}

export interface LoginCredentials {
  identifier: string; // Email or mobile number
  password: string;
}

export interface LoginResult {
  success: boolean;
  role?: UserRole;
  error?: string;
}