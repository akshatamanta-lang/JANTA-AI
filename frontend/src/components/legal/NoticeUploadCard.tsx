import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  ArrowRight,
  Info
} from 'lucide-react';
import { uploadNoticeApi } from '../../api';
import { getErrorMessage } from '../../api/client';

interface NoticeUploadCardProps {
  onUploadSuccess: (noticeId: number) => void;
  onCancel?: () => void;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

export const NoticeUploadCard: React.FC<NoticeUploadCardProps> = ({
  onUploadSuccess,
  onCancel,
}) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadedNoticeId, setUploadedNoticeId] = useState<number | null>(null);

  const validateAndSetFile = (file: File) => {
    setErrorMessage(null);

    // Validate MIME type and file extension (strictly PDF)
    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      setErrorMessage(
        t(
          'notices.errorInvalidType',
          'Only PDF files are supported. Please choose a valid .pdf document.'
        )
      );
      setSelectedFile(null);
      return;
    }

    // Validate size limit (20 MB)
    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage(
        t(
          'notices.errorFileTooLarge',
          'File size exceeds the 20 MB limit. Please select a smaller PDF.'
        )
      );
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setErrorMessage(
        t('notices.errorNoFile', 'Please choose a PDF file before uploading.')
      );
      return;
    }

    try {
      setIsUploading(true);
      setErrorMessage(null);
      setUploadProgress(10);

      const response = await uploadNoticeApi(selectedFile, (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(percentCompleted);
        }
      });

      setUploadedNoticeId(response.notice.id);
      setIsUploading(false);
      setUploadProgress(100);
      onUploadSuccess(response.notice.id);
    } catch (err) {
      setIsUploading(false);
      setUploadProgress(0);
      setErrorMessage(
        getErrorMessage(
          err,
          t('notices.errorLoadingNotice', 'Notice upload failed.')
        )
      );
    }
  };

  const resetSelection = () => {
    setSelectedFile(null);
    setUploadProgress(0);
    setErrorMessage(null);
    setUploadedNoticeId(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-teal-600/30 shadow-md p-6 sm:p-8 space-y-6">
      {/* Title & Dismiss */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold uppercase tracking-wide">
            <Upload className="w-3.5 h-3.5" />
            <span>{t('notices.uploadNotice', 'Upload a Notice')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294A] mt-2">
            {t(
              'notices.uploadInstructions',
              'Select a PDF notice from court, bank, or government office'
            )}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {t('notices.fileSizeLimit', 'Maximum file size: 20 MB (PDF only)')}
          </p>
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Critical Limitation Notice: Text-based PDFs only */}
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start space-x-3 text-amber-900 text-xs sm:text-sm leading-relaxed">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">
            {t(
              'notices.fileLimitations',
              'Important Notice: Currently, only text-based PDF documents are supported. Scanned photos or image-based PDFs without digital computer text cannot be analyzed yet.'
            )}
          </span>
        </div>
      </div>

      {/* Success Banner */}
      {uploadedNoticeId !== null ? (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-emerald-950">
              {t('notices.uploadSuccess', 'Notice uploaded successfully!')}
            </h3>
            <p className="text-sm text-emerald-800 mt-1 max-w-md mx-auto">
              {t(
                'notices.uploadSuccessDesc',
                'Your document is securely saved. You can now inspect its extracted text or generate a simple plain-language explanation.'
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => onUploadSuccess(uploadedNoticeId)}
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-6 py-3 rounded-xl shadow-xs transition-colors text-sm"
            >
              <span>{t('notices.understandNow', 'Understand Notice with AI')}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
            <button
              onClick={resetSelection}
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold px-4 py-3 rounded-xl text-sm transition-colors"
            >
              <span>{t('notices.uploadAnother', 'Upload Another Notice')}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Upload Drag & Drop Area */
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileInputChange}
            className="hidden"
            id="notice-pdf-upload-input"
            disabled={isUploading}
          />

          {!selectedFile ? (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-teal-600 bg-teal-50/50 ring-4 ring-teal-500/20'
                  : 'border-slate-300 hover:border-teal-600 hover:bg-slate-50/70 bg-white'
              }`}
            >
              <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4 border border-teal-200 shadow-xs">
                <FileText className="w-8 h-8" />
              </div>
              <p className="text-base font-bold text-slate-800">
                {t(
                  'notices.dropzonePrompt',
                  'Drag and drop your PDF notice here, or click to browse files'
                )}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                .PDF up to 20 MB
              </p>
            </div>
          ) : (
            /* Selected File Card */
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3 truncate">
                <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="truncate">
                  <div className="text-xs text-slate-500 font-medium">
                    {t('notices.selectedFile', 'Selected File')}
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {selectedFile.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
              </div>

              {!isUploading && (
                <button
                  type="button"
                  onClick={resetSelection}
                  className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-red-300 bg-white transition-colors self-start sm:self-auto"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t('notices.changeFile', 'Choose Another File')}</span>
                </button>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-4 flex items-start space-x-3 text-red-900 text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Upload Progress Bar */}
          {isUploading && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-900">
                <span className="flex items-center space-x-1.5">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                  <span>{t('notices.uploading', 'Uploading notice...')}</span>
                </span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-teal-600 h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Button */}
          {selectedFile && !isUploading && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleUpload}
                disabled={isUploading}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-teal-700 hover:bg-teal-800 text-white font-bold px-8 py-3.5 rounded-xl shadow-xs transition-colors text-sm"
              >
                <Upload className="w-4 h-4" />
                <span>{t('notices.uploadButton', 'Upload Notice Document')}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
