/**
 * Application environment configuration.
 * Centralizes environment variables to prevent hardcoding URLs.
 */

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const APP_CONFIG = {
  apiBaseUrl: API_BASE_URL,
  appName: 'JANTA-AI',
  version: '1.0.0',
  defaultLanguage: 'kn',
  supportedLanguages: ['en', 'kn', 'hi', 'te', 'ta'] as const,
};
