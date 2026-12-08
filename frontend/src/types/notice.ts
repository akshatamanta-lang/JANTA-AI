export type NoticeExplanationLanguage = 'kn' | 'hi' | 'en';

export interface NoticeListItem {
  id: number;
  file_name: string;
  file_path: string;
  file_type: string;
  extracted_text_preview: string | null;
  notice_type: string | null;
  issuing_authority: string | null;
  notice_date: string | null;
  created_at: string | null;
  explanation_language?: NoticeExplanationLanguage | null;
}

export interface NoticeRelatedDocument {
  notice_id: number;
  file_name: string;
  document_role?: string | null;
}

export interface NoticeDetail {
  id: number;
  file_name: string;
  file_path: string;
  file_type: string;
  extracted_text: string | null;
  notice_type: string | null;
  issuing_authority: string | null;
  notice_date: string | null;
  created_at: string | null;
  explanation_language?: NoticeExplanationLanguage | null;
  has_analysis?: boolean;
  available_languages?: string[];
  cached_analysis?: string | null;
  cached_sources?: LegalSource[] | null;
  related_documents?: NoticeRelatedDocument[] | null;
}

export interface LegalSource {
  document_title: string;
  section_number: string;
  page_number: number | null;
}

export interface NoticeAnalyseRequest {
  language?: NoticeExplanationLanguage;
  force_regenerate?: boolean;
}

export interface NoticeAnalysisResponse {
  notice_id: number;
  file_name: string;
  language?: string;
  analysis: string;
  retrieved_context?: string;
  sources: LegalSource[];
  related_documents?: NoticeRelatedDocument[];
  status: string;
  cached?: boolean;
  updated_at?: string;
}

export interface NoticeUploadResponse {
  message: string;
  notice: {
    id: number;
    file_name: string;
    file_path: string;
    file_type: string;
    extracted_text: string | null;
  };
}
