import { AxiosProgressEvent } from 'axios';
import { apiClient } from './client';
import {
  NoticeAnalyseRequest,
  NoticeAnalysisResponse,
  NoticeDetail,
  NoticeListItem,
  NoticeUploadResponse,
} from '../types';

/**
 * Upload a Legal Notice Document
 * POST /notices/upload
 * Requires Bearer Token. Associates notice with current user.
 */
export const uploadNoticeApi = async (
  file: File,
  onUploadProgress?: (progressEvent: AxiosProgressEvent) => void
): Promise<NoticeUploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<NoticeUploadResponse>('/notices/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress,
  });

  return response.data;
};

/**
 * List Notices Belonging to Authenticated User
 * GET /notices/
 * Requires Bearer Token.
 */
export const getNoticesApi = async (): Promise<NoticeListItem[]> => {
  const response = await apiClient.get<{ notices: NoticeListItem[] }>('/notices/');
  return response.data.notices;
};

/**
 * Retrieve Single Notice Detail
 * GET /notices/{notice_id}
 * Requires Bearer Token. Enforces ownership check.
 */
export const getNoticeApi = async (noticeId: number): Promise<NoticeDetail> => {
  const response = await apiClient.get<{ notice: NoticeDetail }>(`/notices/${noticeId}`);
  return response.data.notice;
};

/**
 * Update Notice Explanation Language Selection
 * PATCH /notices/{notice_id}/language
 * Persists preferred explanation language without generating.
 */
export const updateNoticeExplanationLanguageApi = async (
  noticeId: number,
  language: string
): Promise<{ notice_id: number; explanation_language: string; status: string }> => {
  const response = await apiClient.patch<{
    notice_id: number;
    explanation_language: string;
    status: string;
  }>(`/notices/${noticeId}/language`, { language });
  return response.data;
};

/**
 * Analyse Uploaded Legal Notice
 * POST /notices/{notice_id}/analyse
 * Accepts optional language ('kn' | 'hi' | 'en') and force_regenerate flag.
 * Requires Bearer Token. Enforces ownership check.
 */
export const analyseNoticeApi = async (
  noticeId: number,
  payload?: NoticeAnalyseRequest
): Promise<NoticeAnalysisResponse> => {
  const response = await apiClient.post<NoticeAnalysisResponse>(
    `/notices/${noticeId}/analyse`,
    payload || {}
  );
  return response.data;
};
