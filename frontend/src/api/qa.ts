/**
 * General Legal Q&A API Service
 * Interacts with backend /qa endpoints with JWT authorization
 */

import { apiClient, getErrorMessage } from './client';
import {
  GeneralQuestionRequest,
  GeneralQAResponse,
  GeneralQAHistoryResponse,
  GeneralQAHistoryParams
} from '../types/qa';

/**
 * Ask a general legal question against indexed statutory law
 * POST /qa/ask
 * Requires JWT Bearer token attached by apiClient interceptor.
 */
export const askGeneralQuestionApi = async (
  payload: GeneralQuestionRequest
): Promise<GeneralQAResponse> => {
  const question = payload.question?.trim();
  if (!question) {
    throw new Error('Question cannot be empty.');
  }

  try {
    const response = await apiClient.post<GeneralQAResponse>(
      '/qa/ask',
      { question },
      { timeout: 60000 } // Extended timeout for RAG vector search + Gemini generation
    );
    return response.data;
  } catch (error: unknown) {
    // Specifically handle 429 rate limit errors with friendly citizen guidance
    if (typeof error === 'object' && error !== null && 'response' in error) {
      const axiosErr = error as { response?: { status?: number; data?: { detail?: string } } };
      if (axiosErr.response?.status === 429) {
        throw new Error(
          axiosErr.response.data?.detail ||
          'Rate limit reached: You can ask up to 20 questions per minute. Please wait a few seconds and try again.'
        );
      }
    }
    const message = getErrorMessage(error, 'Could not generate legal response. Please try again.');
    throw new Error(message);
  }
};

/**
 * Retrieve paginated general legal Q&A history for the authenticated citizen
 * GET /qa/history
 */
export const getGeneralQAHistoryApi = async (
  params?: GeneralQAHistoryParams
): Promise<GeneralQAHistoryResponse> => {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set('page', String(params.page));
  if (params?.page_size) queryParams.set('page_size', String(params.page_size));
  if (params?.limit) queryParams.set('limit', String(params.limit));
  if (params?.offset) queryParams.set('offset', String(params.offset));
  if (params?.order) queryParams.set('order', params.order);

  const queryString = queryParams.toString();
  const url = queryString ? `/qa/history?${queryString}` : '/qa/history';

  const response = await apiClient.get<GeneralQAHistoryResponse>(url);
  return response.data;
};

/**
 * Retrieve a specific general Q&A conversation detail by query ID
 * GET /qa/history/{query_id}
 */
export const getGeneralQAByIdApi = async (
  queryId: number
): Promise<GeneralQAResponse> => {
  if (!queryId || queryId <= 0) {
    throw new Error('Invalid query ID provided.');
  }

  const response = await apiClient.get<GeneralQAResponse>(`/qa/history/${queryId}`);
  return response.data;
};
