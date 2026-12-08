import { apiClient } from './client';
import {
  AuthResponse,
  LoginCredentials,
  RegisterData,
  User,
  UserProfileUpdate
} from '../types';

/**
 * Public User Registration
 * POST /users/
 * Public registration strictly assigns role 'Citizen' on the backend.
 */
export const registerApi = async (data: RegisterData): Promise<{ message: string; user: User }> => {
  const payload = {
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    password: data.password,
    preferred_language: data.preferred_language || 'Kannada',
  };

  const response = await apiClient.post<{ message: string; user: User }>('/users/', payload);
  return response.data;
};

/**
 * User Login
 * POST /users/login
 * Uses OAuth2PasswordRequestForm:
 * Sends application/x-www-form-urlencoded with 'username' containing the email.
 */
export const loginApi = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  const formData = new URLSearchParams();
  formData.append('username', credentials.email.trim().toLowerCase());
  formData.append('password', credentials.password);
  formData.append('grant_type', 'password');

  const response = await apiClient.post<AuthResponse>('/users/login', formData, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  return response.data;
};

/**
 * Get Authenticated User Profile
 * GET /users/me
 * Authoritative source of user identity and PostgreSQL role.
 */
export const getProfileApi = async (): Promise<{ user: User }> => {
  const response = await apiClient.get<{ user: User }>('/users/me');
  return response.data;
};

/**
 * Update Current User Profile
 * PUT /users/me
 * Only permitted fields (name, preferred_language) can be modified.
 */
export const updateProfileApi = async (data: UserProfileUpdate): Promise<{ message: string; user: User }> => {
  const response = await apiClient.put<{ message: string; user: User }>('/users/me', data);
  return response.data;
};
