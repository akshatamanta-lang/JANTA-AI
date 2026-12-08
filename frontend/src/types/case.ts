import { LegalSource } from './notice';

/**
 * Base Legal Case entity representation
 * Matches database model and GET /cases/ & GET /cases/case/{case_id} output
 */
export interface LegalCase {
  case_id: number;
  case_title: string;
  legal_domain: string | null;
  case_description: string | null;
  status: string;
  created_at: string;
}

/**
 * Case creation request payload
 * Matches backend CaseCreate schema (POST /cases/)
 */
export interface CaseCreateRequest {
  case_title: string;
  legal_domain?: string | null;
  case_description?: string | null;
  user_id?: number | null;
}

/**
 * Case creation response
 * Returned by POST /cases/
 */
export interface CaseCreateResponse {
  message: string;
  case_id: number;
}

/**
 * Case update request payload
 * Matches backend CaseUpdate schema (PUT /cases/case/{case_id})
 */
export interface CaseUpdateRequest {
  case_title?: string | null;
  legal_domain?: string | null;
  case_description?: string | null;
  status?: string | null;
}

/**
 * Case detail response wrapper
 * Returned by GET /cases/case/{case_id}
 */
export interface CaseDetailResponse {
  case: LegalCase;
}

/**
 * Case update response wrapper
 * Returned by PUT /cases/case/{case_id}
 */
export interface CaseUpdateResponse {
  message: string;
  case: LegalCase;
}

/**
 * Case deletion response
 * Returned by DELETE /cases/case/{case_id}
 */
export interface CaseDeleteResponse {
  message: string;
  case_id: number;
}

/**
 * Document attached to a case
 * Returned by GET /cases/{case_id}/documents
 */
export interface CaseDocument {
  case_document_id: number;
  notice_id: number;
  document_role: string;
  created_at: string;
  file_name: string;
  notice_type: string | null;
  issuing_authority: string | null;
  notice_date: string | null;
}

/**
 * Document attachment request payload
 * Matches backend CaseDocumentCreate schema (POST /cases/documents)
 */
export interface CaseDocumentAttachRequest {
  case_id: number;
  notice_id: number;
  document_role?: string;
}

/**
 * Document attachment response
 * Returned by POST /cases/documents
 */
export interface CaseDocumentAttachResponse {
  message: string;
}

/**
 * Document detachment / removal response
 * Returned by DELETE /cases/{case_id}/documents/{notice_id}
 */
export interface CaseDocumentRemoveResponse {
  message: string;
  case_id: number;
  notice_id: number;
}

/**
 * Case-level Question request payload
 * Matches backend QuestionRequest schema (POST /qa/case/{case_id}/ask)
 */
export interface CaseQuestionRequest {
  question: string;
}

/**
 * Document source cited in case Q&A answer
 * Extracted from case documents during RAG processing
 */
export interface CaseDocumentSource {
  notice_id: number;
  document_role: string;
  file_name: string;
  notice_type: string | null;
  issuing_authority: string | null;
  notice_date: string | null;
}

/**
 * Case-level Q&A response
 * Returned by POST /qa/case/{case_id}/ask and in GET /qa/case/{case_id}/history
 */
export interface CaseQAResponse {
  id?: number;
  query_id?: number;
  response_id?: number;
  case_id: number;
  case_title?: string;
  question: string;
  answer: string | null;
  document_sources: CaseDocumentSource[];
  legal_sources: LegalSource[];
  total_documents?: number;
  readable_documents?: number;
  status: string;
  created_at?: string;
}

/**
 * Case-level conversation history response wrapper
 * Returned by GET /qa/case/{case_id}/history
 */
export interface CaseQAHistoryResponse {
  case_id: number;
  case_title: string;
  total: number;
  conversations: CaseQAResponse[];
  history: CaseQAResponse[];
}
