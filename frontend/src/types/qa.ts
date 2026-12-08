/**
 * General Legal Q&A TypeScript Definitions
 * Aligned with backend routes/qa.py schemas
 */

export interface GeneralLegalSource {
  document_title: string;
  section_number: string;
  page_number?: number | null;
  extracted_content?: string;
  section?: string;
  chunk_text?: string;
}

export interface GeneralQuestionRequest {
  question: string;
}

export interface GeneralQAResponse {
  query_id: number;
  response_id?: number | null;
  question: string;
  answer: string;
  document_sources?: unknown[];
  legal_sources: GeneralLegalSource[];
  sources?: GeneralLegalSource[];
  created_at: string;
  status: 'success' | 'insufficient_evidence' | string;
}

export interface GeneralQAHistoryResponse {
  items: GeneralQAResponse[];
  conversations?: GeneralQAResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface GeneralQAHistoryParams {
  page?: number;
  page_size?: number;
  limit?: number;
  offset?: number;
  order?: 'asc' | 'desc';
}
