import { apiClient } from './client';
import {
  CaseCreateRequest,
  CaseCreateResponse,
  CaseDeleteResponse,
  CaseDetailResponse,
  CaseDocument,
  CaseDocumentAttachRequest,
  CaseDocumentAttachResponse,
  CaseDocumentRemoveResponse,
  CaseQuestionRequest,
  CaseQAResponse,
  CaseQAHistoryResponse,
  CaseUpdateRequest,
  CaseUpdateResponse,
  LegalCase,
} from '../types';

/**
 * Create a new Legal Case Dossier
 * POST /cases/
 * Requires Bearer Token. Associates case with the authenticated user.
 */
export const createCaseApi = async (
  payload: CaseCreateRequest
): Promise<CaseCreateResponse> => {
  const trimmedTitle = payload.case_title?.trim() || '';
  if (!trimmedTitle || trimmedTitle.length < 2) {
    throw new Error('Case title must be at least 2 characters long.');
  }

  const response = await apiClient.post<CaseCreateResponse>('/cases/', {
    ...payload,
    case_title: trimmedTitle,
    legal_domain: payload.legal_domain?.trim() || null,
    case_description: payload.case_description?.trim() || null,
  });

  return response.data;
};

/**
 * List all legal cases belonging to the authenticated user
 * GET /cases/
 * Requires Bearer Token. Returns cases sorted by creation date descending.
 */
export const getCasesApi = async (): Promise<LegalCase[]> => {
  const response = await apiClient.get<LegalCase[]>('/cases/');
  return response.data || [];
};

/**
 * Retrieve single case details by case ID
 * GET /cases/case/{case_id}
 * Requires Bearer Token. Enforces user ownership check.
 */
export const getCaseApi = async (caseId: number): Promise<LegalCase> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const response = await apiClient.get<CaseDetailResponse>(`/cases/case/${caseId}`);
  return response.data.case;
};

/**
 * Update permitted legal case details
 * PUT /cases/case/{case_id}
 * Requires Bearer Token. Enforces user ownership check.
 */
export const updateCaseApi = async (
  caseId: number,
  payload: CaseUpdateRequest
): Promise<LegalCase> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const response = await apiClient.put<CaseUpdateResponse>(
    `/cases/case/${caseId}`,
    payload
  );
  return response.data.case;
};

/**
 * Delete a case and its document associations
 * DELETE /cases/case/{case_id}
 * Requires Bearer Token. Enforces user ownership check.
 */
export const deleteCaseApi = async (caseId: number): Promise<CaseDeleteResponse> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const response = await apiClient.delete<CaseDeleteResponse>(`/cases/case/${caseId}`);
  return response.data;
};

/**
 * Link an existing uploaded notice to a case with a designated role
 * POST /cases/documents
 * Requires Bearer Token. Verifies caller owns BOTH the case and the notice.
 */
export const attachCaseDocumentApi = async (
  payload: CaseDocumentAttachRequest
): Promise<CaseDocumentAttachResponse> => {
  if (!payload.case_id || payload.case_id <= 0) {
    throw new Error('Invalid case ID provided.');
  }
  if (!payload.notice_id || payload.notice_id <= 0) {
    throw new Error('Invalid notice ID provided.');
  }

  const response = await apiClient.post<CaseDocumentAttachResponse>(
    '/cases/documents',
    {
      case_id: payload.case_id,
      notice_id: payload.notice_id,
      document_role: payload.document_role?.trim() || 'Supporting Document',
    }
  );

  return response.data;
};

/**
 * List all documents associated with a case
 * GET /cases/{case_id}/documents
 * Requires Bearer Token. Enforces user ownership check.
 */
export const getCaseDocumentsApi = async (caseId: number): Promise<CaseDocument[]> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const response = await apiClient.get<CaseDocument[]>(`/cases/${caseId}/documents`);
  return response.data || [];
};

/**
 * Remove a linked document association from a case
 * DELETE /cases/{case_id}/documents/{notice_id}
 * Requires Bearer Token. Enforces user ownership check.
 */
export const removeCaseDocumentApi = async (
  caseId: number,
  noticeId: number
): Promise<CaseDocumentRemoveResponse> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }
  if (!noticeId || noticeId <= 0) {
    throw new Error('Invalid notice ID provided.');
  }

  const response = await apiClient.delete<CaseDocumentRemoveResponse>(
    `/cases/${caseId}/documents/${noticeId}`
  );
  return response.data;
};

/**
 * Ask a case-level legal question across all attached documents
 * POST /qa/case/{case_id}/ask
 * Requires Bearer Token. Enforces user ownership check.
 */
export const askCaseQuestionApi = async (
  caseId: number,
  payload: CaseQuestionRequest
): Promise<CaseQAResponse> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const question = payload.question?.trim();
  if (!question) {
    throw new Error('Question cannot be empty.');
  }

  const response = await apiClient.post<CaseQAResponse>(
    `/qa/case/${caseId}/ask`,
    { question }
  );

  return response.data;
};

/**
 * Retrieve persistent conversation history for a case
 * GET /qa/case/{case_id}/history
 * Requires Bearer Token. Enforces user ownership check.
 */
export const getCaseQAHistoryApi = async (
  caseId: number,
  order: 'asc' | 'desc' = 'asc'
): Promise<CaseQAResponse[]> => {
  if (!caseId || caseId <= 0) {
    throw new Error('Invalid case ID provided.');
  }

  const response = await apiClient.get<CaseQAHistoryResponse | CaseQAResponse[]>(
    `/qa/case/${caseId}/history?order=${order}`
  );

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (response.data && Array.isArray(response.data.conversations)) {
    return response.data.conversations;
  }

  if (response.data && Array.isArray((response.data as { history?: CaseQAResponse[] }).history)) {
    return (response.data as { history: CaseQAResponse[] }).history;
  }

  return [];
};
