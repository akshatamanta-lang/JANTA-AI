export type UserRole = 'Citizen' | 'Admin' | 'Lawyer';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  preferred_language: string;
  created_at?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  preferred_language?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface UserProfileUpdate {
  name?: string;
  preferred_language?: string;
}
