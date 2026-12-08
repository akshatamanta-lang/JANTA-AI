import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  FolderOpen,
  Edit3,
  Trash2,
  Calendar,
  Tag,
  FileText,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Layers,
  X,
  FileCheck2,
  Building2,
  Lock,
  Plus,
  Paperclip,
  Check,
  Sparkles,
  Send,
  HelpCircle,
  Scale,
  Info,
  Clock,
  History,
} from 'lucide-react';
import {
  getCaseApi,
  getCaseDocumentsApi,
  updateCaseApi,
  deleteCaseApi,
  getNoticesApi,
  attachCaseDocumentApi,
  removeCaseDocumentApi,
  askCaseQuestionApi,
  getCaseQAHistoryApi,
} from '../../api';
import { getErrorMessage } from '../../api/client';
import {
  DocumentCitationTarget,
  MarkdownRenderer,
} from '../../components/common';
import {
  mapLanguageToSpeechLocale,
  stopAllSpeech,
  TextToSpeechControls,
  useSpeechRecognition,
  VoiceInputButton,
  VoiceStatusRegion,
} from '../../components/voice';
import {
  normalizeLanguageCode,
  SUPPORTED_LANGUAGES,
  SupportedLanguageCode,
} from '../../utils/i18n';
import {
  LegalCase,
  CaseDocument,
  CaseUpdateRequest,
  NoticeListItem,
  CaseDocumentAttachRequest,
  CaseQAResponse,
} from '../../types';

export const CaseDetailPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const parsedCaseId = Number(caseId);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editDomain, setEditDomain] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editStatus, setEditStatus] = useState<string>('active');
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Case Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);

  // Attach Document Modal State
  const [isAttachModalOpen, setIsAttachModalOpen] = useState<boolean>(false);
  const [selectedNoticeId, setSelectedNoticeId] = useState<number | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>('Supporting Document');
  const [attachError, setAttachError] = useState<string | null>(null);

  // Remove Document Confirmation Modal State
  const [documentToRemove, setDocumentToRemove] = useState<CaseDocument | null>(null);

  // Success message
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Case-Level AI Q&A State
  const [questionInput, setQuestionInput] = useState<string>('');
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [qaValidation, setQaValidation] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const [qaError, setQaError] = useState<string | null>(null);

  // Case Q&A Smart Auto-Scroll Refs
  const qaSectionRef = useRef<HTMLElement | null>(null);
  const pendingQuestionRef = useRef<HTMLDivElement | null>(null);
  const latestConversationRef = useRef<HTMLDivElement | null>(null);
  const qaErrorRef = useRef<HTMLDivElement | null>(null);
  const userPausedAutoScrollRef = useRef<boolean>(false);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const programmaticTargetTopRef = useRef<number | null>(null);
  const programmaticDirectionRef = useRef<-1 | 0 | 1>(0);
  const programmaticTimerRef = useRef<number | null>(null);
  const lastTouchYRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef<number>(0);
  const pendingScrollPhaseRef = useRef<'none' | 'submitted' | 'awaiting_response'>('none');
  const lastSeenLatestKeyRef = useRef<string | number | null>(null);
  const historyInitializedRef = useRef<boolean>(false);

  // Case-Level Speech-to-Text Integration (synced with global language, independently switchable)
  const globalLangCode = normalizeLanguageCode(i18n.language);
  const [speechLangCode, setSpeechLangCode] = useState<SupportedLanguageCode>(globalLangCode);

  useEffect(() => {
    setSpeechLangCode(globalLangCode);
  }, [globalLangCode]);

  const speechLocale = mapLanguageToSpeechLocale(speechLangCode);
  const activeSpeechLangInfo =
    SUPPORTED_LANGUAGES.find((l) => l.code === speechLangCode) || SUPPORTED_LANGUAGES[0];
  const activeSpeechLanguages = SUPPORTED_LANGUAGES.filter((l) => l.status === 'active');
  const suppressVoiceUntilIdleRef = useRef<boolean>(false);

  const handleAppendRecognizedSpeech = useCallback((transcript: string) => {
    if (suppressVoiceUntilIdleRef.current) return;
    const cleaned = transcript.trim();
    if (!cleaned) return;
    setQaValidation(null);
    setQaError(null);
    setQuestionInput((prev) => {
      if (!prev) return cleaned;
      const needsSpace = !/\s$/.test(prev);
      return needsSpace ? `${prev} ${cleaned}` : `${prev}${cleaned}`;
    });
  }, []);

  const {
    isSupported: isVoiceSupported,
    speechState,
    isListening,
    interimTranscript,
    errorType: voiceErrorType,
    startListening,
    stopListening,
    clearError: clearVoiceError,
  } = useSpeechRecognition({
    locale: speechLocale,
    onFinalTranscript: handleAppendRecognizedSpeech,
  });

  useEffect(() => {
    if (!suppressVoiceUntilIdleRef.current) return;
    if (speechState === 'idle') {
      suppressVoiceUntilIdleRef.current = false;
    } else if (speechState === 'error') {
      clearVoiceError();
      suppressVoiceUntilIdleRef.current = false;
    }
  }, [speechState, clearVoiceError]);

  const handleStartVoiceInput = () => {
    if (isAsking) return;
    suppressVoiceUntilIdleRef.current = false;
    stopAllSpeech();
    setQaValidation(null);
    setQaError(null);
    clearVoiceError();
    startListening();
  };

  // 1. Fetch Persistent Case Conversation History
  const {
    data: historyData,
    isLoading: isLoadingHistory,
  } = useQuery<CaseQAResponse[]>({
    queryKey: ['case-qa-history', parsedCaseId],
    queryFn: () => getCaseQAHistoryApi(parsedCaseId, 'asc'),
    enabled: Boolean(parsedCaseId && parsedCaseId > 0),
  });

  const conversations = historyData || [];

  const getConversationKey = (item: CaseQAResponse, fallbackIdx: number): string | number =>
    item.query_id ?? item.id ?? item.response_id ?? fallbackIdx;

  const prefersReducedMotion = useCallback((): boolean => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const getScrollContainer = useCallback((el: HTMLElement | null): HTMLElement | null => {
    if (typeof window === 'undefined' || !el) return null;
    let parent: HTMLElement | null = el.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      const style = window.getComputedStyle(parent);
      const overflowY = style.overflowY;
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        parent.scrollHeight > parent.clientHeight + 2
      ) {
        return parent;
      }
      parent = parent.parentElement;
    }
    return null;
  }, []);

  const readScrollMetrics = useCallback((container: HTMLElement | null) => {
    if (container) {
      const containerRect = container.getBoundingClientRect();
      return {
        top: container.scrollTop,
        clientHeight: container.clientHeight,
        scrollHeight: container.scrollHeight,
        vpTop: containerRect.top,
        vpBottom: containerRect.bottom,
      };
    }
    const docEl = document.scrollingElement || document.documentElement;
    const vh = window.innerHeight || docEl.clientHeight;
    return {
      top: window.scrollY ?? docEl.scrollTop ?? 0,
      clientHeight: vh,
      scrollHeight: docEl.scrollHeight,
      vpTop: 0,
      vpBottom: vh,
    };
  }, []);

  const cancelProgrammaticScrollTracking = useCallback(() => {
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
      programmaticTimerRef.current = null;
    }
    isProgrammaticScrollRef.current = false;
    programmaticTargetTopRef.current = null;
    programmaticDirectionRef.current = 0;
  }, []);

  const scrollElementIntoView = useCallback(
    (target: HTMLElement | null, mode: 'start' | 'smart' | 'center' = 'smart') => {
      if (typeof window === 'undefined' || !target) return;
      const container = getScrollContainer(target);
      const metrics = readScrollMetrics(container);
      const rect = target.getBoundingClientRect();
      const margin = 24;
      const safeTop = metrics.vpTop + margin;
      const safeBottom = metrics.vpBottom - margin;

      let delta = 0;
      if (mode === 'center') {
        const targetCenter = rect.top + rect.height / 2;
        const vpCenter = metrics.vpTop + metrics.clientHeight / 2;
        delta = targetCenter - vpCenter;
      } else {
        const alreadyVisible = rect.top >= safeTop && rect.bottom <= safeBottom;
        if (alreadyVisible) return;

        const topDelta = rect.top - safeTop;
        const bottomDelta = rect.bottom - safeBottom;
        if (mode === 'start' || rect.height > metrics.clientHeight - margin * 2 || rect.top < safeTop) {
          delta = topDelta;
        } else {
          delta = bottomDelta;
        }
      }

      if (Math.abs(delta) < 4) return;

      const maxTop = Math.max(0, metrics.scrollHeight - metrics.clientHeight);
      const nextTop = Math.min(maxTop, Math.max(0, metrics.top + delta));
      if (
        isProgrammaticScrollRef.current &&
        programmaticTargetTopRef.current !== null &&
        Math.abs(nextTop - programmaticTargetTopRef.current) <= 6
      ) {
        return;
      }

      cancelProgrammaticScrollTracking();
      const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
      isProgrammaticScrollRef.current = true;
      programmaticTargetTopRef.current = nextTop;
      programmaticDirectionRef.current = nextTop >= metrics.top ? 1 : -1;

      programmaticTimerRef.current = window.setTimeout(
        () => {
          const settledMetrics = readScrollMetrics(container);
          lastScrollTopRef.current = settledMetrics.top;
          cancelProgrammaticScrollTracking();
        },
        behavior === 'auto' ? 80 : 650
      );

      if (container) {
        container.scrollTo({ top: nextTop, behavior });
      } else {
        window.scrollTo({ top: nextTop, behavior });
      }
    },
    [cancelProgrammaticScrollTracking, getScrollContainer, prefersReducedMotion, readScrollMetrics]
  );

  // Reset per-case conversation scroll tracking cleanly when switching cases
  useEffect(() => {
    historyInitializedRef.current = false;
    lastSeenLatestKeyRef.current = null;
    pendingScrollPhaseRef.current = 'none';
    userPausedAutoScrollRef.current = false;
    setPendingQuestion(null);
    cancelProgrammaticScrollTracking();
  }, [parsedCaseId, cancelProgrammaticScrollTracking]);

  // Respect user manual upward scrolling and resume when returning near the bottom
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialContainer = getScrollContainer(qaSectionRef.current);
    lastScrollTopRef.current = readScrollMetrics(initialContainer).top;

    const pauseAutoScroll = () => {
      cancelProgrammaticScrollTracking();
      userPausedAutoScrollRef.current = true;
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY < -2) {
        const container = getScrollContainer(qaSectionRef.current);
        const metrics = readScrollMetrics(container);
        const distFromBottom = metrics.scrollHeight - (metrics.top + metrics.clientHeight);
        if (distFromBottom > 60 || isProgrammaticScrollRef.current) {
          pauseAutoScroll();
        }
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      lastTouchYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const prevY = lastTouchYRef.current;
      const curY = e.touches[0]?.clientY ?? null;
      if (prevY !== null && curY !== null && curY - prevY > 6) {
        const container = getScrollContainer(qaSectionRef.current);
        const metrics = readScrollMetrics(container);
        const distFromBottom = metrics.scrollHeight - (metrics.top + metrics.clientHeight);
        if (distFromBottom > 60 || isProgrammaticScrollRef.current) {
          pauseAutoScroll();
        }
      }
      lastTouchYRef.current = curY;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home') {
        pauseAutoScroll();
      }
    };

    const handleScroll = (e: Event) => {
      const container = getScrollContainer(qaSectionRef.current);
      const isMainScroller = container
        ? e.target === container
        : e.target === document || e.target === document.documentElement || e.target === document.body;
      if (!isMainScroller) return;

      const metrics = readScrollMetrics(container);
      const currentTop = metrics.top;
      const distFromBottom = metrics.scrollHeight - (currentTop + metrics.clientHeight);
      const deltaTop = currentTop - lastScrollTopRef.current;

      if (isProgrammaticScrollRef.current && programmaticTargetTopRef.current !== null) {
        const movedOppositeToProgrammatic =
          (programmaticDirectionRef.current === 1 && deltaTop < -6) ||
          (programmaticDirectionRef.current === -1 && deltaTop > 6);
        if (movedOppositeToProgrammatic) {
          cancelProgrammaticScrollTracking();
        } else {
          if (Math.abs(currentTop - programmaticTargetTopRef.current) <= 4) {
            cancelProgrammaticScrollTracking();
          }
          lastScrollTopRef.current = currentTop;
          return;
        }
      }

      if (deltaTop < -6 && distFromBottom > 100) {
        userPausedAutoScrollRef.current = true;
      } else if (deltaTop > 0 && distFromBottom <= 80) {
        userPausedAutoScrollRef.current = false;
      }

      lastScrollTopRef.current = currentTop;
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    document.addEventListener('scroll', handleScroll, { passive: true, capture: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('scroll', handleScroll, { capture: true });
      cancelProgrammaticScrollTracking();
    };
  }, [cancelProgrammaticScrollTracking, getScrollContainer, readScrollMetrics]);

  // 1. Scroll submitted active question & analyzing card into view cleanly
  useEffect(() => {
    if (!isAsking || !pendingQuestion || pendingScrollPhaseRef.current !== 'submitted') {
      return;
    }
    pendingScrollPhaseRef.current = 'awaiting_response';
    if (userPausedAutoScrollRef.current) return;

    const rafId = window.requestAnimationFrame(() => {
      if (!userPausedAutoScrollRef.current && pendingQuestionRef.current) {
        scrollElementIntoView(pendingQuestionRef.current, 'start');
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isAsking, pendingQuestion, scrollElementIntoView]);

  // 2. Scroll newly completed AI response into view cleanly (handling async Markdown layout without duplicate scrolls)
  useEffect(() => {
    const latestIdx = conversations.length - 1;
    const latestItem = latestIdx >= 0 ? conversations[latestIdx] : null;
    const latestKey = latestItem ? getConversationKey(latestItem, latestIdx) : null;

    if (!historyInitializedRef.current) {
      if (!isLoadingHistory) {
        historyInitializedRef.current = true;
        lastSeenLatestKeyRef.current = latestKey;
      }
      return;
    }

    if (latestKey === null || latestKey === lastSeenLatestKeyRef.current) {
      return;
    }

    lastSeenLatestKeyRef.current = latestKey;
    if (pendingScrollPhaseRef.current === 'awaiting_response') {
      pendingScrollPhaseRef.current = 'none';
    }

    if (userPausedAutoScrollRef.current || !latestConversationRef.current) {
      return;
    }

    let rafId = 0;
    let observer: ResizeObserver | null = null;
    let settleTimer: number | null = null;

    const syncToLatestCard = () => {
      if (userPausedAutoScrollRef.current || !latestConversationRef.current) return;
      scrollElementIntoView(latestConversationRef.current, 'smart');
    };

    rafId = window.requestAnimationFrame(() => {
      syncToLatestCard();
      if (typeof ResizeObserver !== 'undefined' && latestConversationRef.current) {
        observer = new ResizeObserver(() => {
          syncToLatestCard();
        });
        observer.observe(latestConversationRef.current);
        settleTimer = window.setTimeout(() => {
          observer?.disconnect();
          observer = null;
        }, 600);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
      }
      observer?.disconnect();
    };
  }, [conversations, isLoadingHistory, scrollElementIntoView]);

  // 3. Keep Q&A submission errors visible if user wasn't scrolled elsewhere
  useEffect(() => {
    if (!qaError || isAsking || userPausedAutoScrollRef.current || !qaErrorRef.current) return;
    const rafId = window.requestAnimationFrame(() => {
      scrollElementIntoView(qaErrorRef.current, 'smart');
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [qaError, isAsking, scrollElementIntoView]);

  // 1. Fetch Case Details
  const {
    data: caseData,
    isLoading: isLoadingCase,
    isError: isCaseError,
    error: caseError,
  } = useQuery<LegalCase>({
    queryKey: ['case', parsedCaseId],
    queryFn: () => getCaseApi(parsedCaseId),
    enabled: Boolean(parsedCaseId && parsedCaseId > 0),
  });

  // 2. Fetch Attached Documents
  const {
    data: documents,
    isLoading: isLoadingDocs,
    isError: isDocsError,
  } = useQuery<CaseDocument[]>({
    queryKey: ['case-documents', parsedCaseId],
    queryFn: () => getCaseDocumentsApi(parsedCaseId),
    enabled: Boolean(parsedCaseId && parsedCaseId > 0),
  });

  // 3. Fetch User's Uploaded Notices (for the attach document modal)
  const {
    data: userNotices,
    isLoading: isLoadingUserNotices,
  } = useQuery<NoticeListItem[]>({
    queryKey: ['notices'],
    queryFn: getNoticesApi,
    enabled: isAttachModalOpen,
  });

  // Filter out notices that are already attached to this case
  const attachedNoticeIds = new Set((documents || []).map((d) => d.notice_id));
  const availableNotices = (userNotices || []).filter(
    (n) => !attachedNoticeIds.has(n.id)
  );

  // 4. Update Case Mutation
  const updateMutation = useMutation({
    mutationFn: (payload: CaseUpdateRequest) =>
      updateCaseApi(parsedCaseId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['case', parsedCaseId], updated);
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsEditModalOpen(false);
      setEditError(null);
      setActionSuccess(t('cases.updateSuccess', 'Case dossier updated successfully'));
      setTimeout(() => setActionSuccess(null), 5000);
    },
    onError: (err: unknown) => {
      setEditError(getErrorMessage(err, 'Failed to update case dossier.'));
    },
  });

  // 5. Delete Case Mutation
  const deleteMutation = useMutation({
    mutationFn: () => deleteCaseApi(parsedCaseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsDeleteModalOpen(false);
      navigate('/citizen/cases', { replace: true });
    },
    onError: (err: unknown) => {
      alert(getErrorMessage(err, 'Failed to delete case dossier.'));
      setIsDeleteModalOpen(false);
    },
  });

  // 6. Attach Document Mutation
  const attachMutation = useMutation({
    mutationFn: (payload: CaseDocumentAttachRequest) =>
      attachCaseDocumentApi(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['case-documents', parsedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsAttachModalOpen(false);
      setSelectedNoticeId(null);
      setSelectedRole('Supporting Document');
      setAttachError(null);
      const msg =
        data?.message === 'Notice is already linked to this case'
          ? t('cases.alreadyAttached', 'This notice is already linked to this case dossier.')
          : t('cases.attachSuccess', 'Document attached to case dossier successfully');
      setActionSuccess(msg);
      setTimeout(() => setActionSuccess(null), 5000);
    },
    onError: (err: unknown) => {
      setAttachError(getErrorMessage(err, 'Failed to attach document to case.'));
    },
  });

  // 7. Remove Document Association Mutation
  const removeMutation = useMutation({
    mutationFn: (noticeId: number) =>
      removeCaseDocumentApi(parsedCaseId, noticeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-documents', parsedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setDocumentToRemove(null);
      setActionSuccess(
        t('cases.removeSuccess', 'Document removed from case dossier successfully')
      );
      setTimeout(() => setActionSuccess(null), 5000);
    },
    onError: (err: unknown) => {
      alert(getErrorMessage(err, 'Failed to remove document association.'));
      setDocumentToRemove(null);
    },
  });

  const handleOpenEditModal = () => {
    if (!caseData) return;
    setEditTitle(caseData.case_title);
    setEditDomain(caseData.legal_domain || '');
    setEditDescription(caseData.case_description || '');
    setEditStatus(caseData.status || 'active');
    setEditError(null);
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle || trimmedTitle.length < 2) {
      setEditError(t('cases.titleRequired', 'Case title must be at least 2 characters long'));
      return;
    }
    setEditError(null);
    updateMutation.mutate({
      case_title: trimmedTitle,
      legal_domain: editDomain.trim() || null,
      case_description: editDescription.trim() || null,
      status: editStatus.trim() || null,
    });
  };

  const handleOpenAttachModal = () => {
    setSelectedNoticeId(null);
    setSelectedRole('Supporting Document');
    setAttachError(null);
    setIsAttachModalOpen(true);
  };

  const handleAttachSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNoticeId) {
      setAttachError(t('cases.selectNoticeError', 'Please select a document to attach.'));
      return;
    }
    setAttachError(null);
    attachMutation.mutate({
      case_id: parsedCaseId,
      notice_id: selectedNoticeId,
      document_role: selectedRole,
    });
  };

  // Case-Level AI Q&A Submission Handler
  const handleAskQuestion = async () => {
    if (isListening || speechState === 'starting') {
      stopListening();
    }
    clearVoiceError();

    const questionToAsk = questionInput.trim();
    if (!questionToAsk) {
      setQaValidation(t('cases.qaQuestionRequired', 'Please enter a question before submitting.'));
      return;
    }
    setQaValidation(null);
    setQaError(null);
    setPendingQuestion(questionToAsk);
    userPausedAutoScrollRef.current = false;
    pendingScrollPhaseRef.current = 'submitted';
    setIsAsking(true);

    try {
      const response = await askCaseQuestionApi(parsedCaseId, { question: questionToAsk });
      // Immediately update query cache to show new conversation in history
      queryClient.setQueryData<CaseQAResponse[]>(['case-qa-history', parsedCaseId], (old) => {
        return old ? [...old, response] : [response];
      });
      queryClient.invalidateQueries({ queryKey: ['case-qa-history', parsedCaseId] });
      setPendingQuestion(null);
      setQuestionInput('');
    } catch (err: unknown) {
      pendingScrollPhaseRef.current = 'none';
      setPendingQuestion(null);
      setQaError(getErrorMessage(err, 'Could not generate case-level legal response.'));
    } finally {
      setIsAsking(false);
    }
  };

  const handleSelectSuggestedPrompt = (promptText: string) => {
    if (isListening || speechState === 'starting' || speechState === 'processing') {
      suppressVoiceUntilIdleRef.current = true;
      if (isListening || speechState === 'starting') {
        stopListening();
      }
    }
    setQaValidation(null);
    setQaError(null);
    clearVoiceError();
    setQuestionInput(promptText);
  };

  const getStatusBadgeStyle = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'closed':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'pending':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-blue-50 text-blue-800 border-blue-200';
    }
  };

  // Error / Loading checks
  if (isLoadingCase) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center max-w-4xl mx-auto shadow-xs my-8">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-4" />
        <p className="text-base font-semibold text-slate-700">
          {t('common.loading', 'Loading case dossier details...')}
        </p>
      </div>
    );
  }

  // Handle Unauthorized / 403 Forbidden or 404 Not Found
  if (isCaseError || !caseData) {
    const errorMsg = getErrorMessage(caseError, 'Case dossier not found.');
    const isUnauthorized =
      errorMsg.toLowerCase().includes('not authorized') ||
      (caseError as { response?: { status?: number } })?.response?.status === 403;

    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 shadow-xs text-center space-y-5">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl mx-auto flex items-center justify-center border border-red-100">
          {isUnauthorized ? <Lock className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
        </div>
        <h2 className="text-xl font-bold text-slate-900">
          {isUnauthorized
            ? t('cases.unauthorizedTitle', 'Access Restricted')
            : t('common.error', 'Case Dossier Unavailable')}
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          {isUnauthorized
            ? t(
                'cases.unauthorizedDesc',
                'You are not authorized to view this case dossier because it belongs to another citizen.'
              )
            : errorMsg}
        </p>
        <div className="pt-2">
          <Link
            to="/citizen/cases"
            className="inline-flex items-center space-x-2 bg-[#0F294A] text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-[#1B4D89] transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('cases.backToCases', 'Back to My Cases')}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 max-w-5xl mx-auto pb-16">
      {/* 1. Navigation Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          to="/citizen/cases"
          className="inline-flex items-center space-x-2 text-xs font-bold text-slate-700 hover:text-blue-700 bg-white border border-slate-200 hover:border-blue-300 px-3.5 py-2 rounded-xl transition-all shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('cases.backToCases', 'Back to My Cases')}</span>
        </Link>

        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          <button
            onClick={handleOpenEditModal}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-600" />
            <span>{t('cases.editCase', 'Edit Case')}</span>
          </button>
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-all shadow-2xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('cases.deleteCase', 'Delete Case')}</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {actionSuccess && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex items-center space-x-3 text-emerald-800 text-sm font-semibold shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* 2. Main Case Header Banner */}
      <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center space-x-1 text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold">
            <FolderOpen className="w-3 h-3" />
            <span>Dossier #{caseData.case_id}</span>
          </span>

          <span
            className={`text-xs px-2.5 py-0.5 rounded-full font-bold border uppercase tracking-wider ${getStatusBadgeStyle(
              caseData.status
            )}`}
          >
            {t(`cases.status${caseData.status.charAt(0).toUpperCase() + caseData.status.slice(1)}`, caseData.status)}
          </span>

          {caseData.legal_domain && (
            <span className="inline-flex items-center space-x-1 text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
              <Tag className="w-3 h-3 text-slate-500 shrink-0" />
              <span>{caseData.legal_domain}</span>
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight">
          {caseData.case_title}
        </h1>

        <div className="text-sm text-slate-700 leading-relaxed max-w-4xl pt-1">
          {caseData.case_description ? (
            <p className="whitespace-pre-wrap">{caseData.case_description}</p>
          ) : (
            <p className="italic text-slate-400">
              {t('common.noDescription', 'No description provided for this case.')}
            </p>
          )}
        </div>

        {/* Metadata Footer */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center space-x-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {t('cases.created', 'Created')}:{' '}
              <strong className="text-slate-700">
                {caseData.created_at
                  ? new Date(caseData.created_at).toLocaleDateString()
                  : '—'}
              </strong>
            </span>
          </div>

          <div className="inline-flex items-center space-x-1.5 text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
            <span>Authenticated Citizen Dossier</span>
          </div>
        </div>
      </section>

      {/* 3. Attached Documents Section */}
      <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Layers className="w-5 h-5 text-blue-700" />
              <h2 className="text-lg sm:text-xl font-bold text-[#0F294A]">
                {t('cases.attachedDocsTitle', 'Attached Evidence Documents')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              {t(
                'cases.attachedDocsSubtitle',
                'Notices, responses, and legal records linked to this case dossier.'
              )}
            </p>
          </div>

          <div className="flex items-center space-x-3 self-start sm:self-auto">
            <div className="inline-flex items-center space-x-1 text-xs font-bold px-3 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200">
              <span>{documents?.length || 0} Attached</span>
            </div>

            {/* Attach Document Action Button */}
            <button
              onClick={handleOpenAttachModal}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('cases.attachDocButton', 'Attach Document')}</span>
            </button>
          </div>
        </div>

        {/* Document List */}
        {isLoadingDocs ? (
          <div className="p-8 text-center">
            <Loader2 className="w-6 h-6 text-blue-600 animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading case documents...</p>
          </div>
        ) : isDocsError ? (
          <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-center text-xs text-red-700">
            Failed to load attached documents.
          </div>
        ) : !documents || documents.length === 0 ? (
          <div className="text-center p-8 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-3">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              {t('cases.noAttachedDocs', 'No documents currently attached to this case dossier.')}
            </p>
            <button
              onClick={handleOpenAttachModal}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('cases.attachDocButton', 'Attach Document')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.map((doc) => (
              <div
                key={doc.case_document_id}
                className="bg-slate-50/70 border border-slate-200 rounded-xl p-4.5 hover:border-blue-300 hover:bg-white transition-all space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  {/* Role Badge & Date */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-100 text-blue-900 border border-blue-200">
                      {doc.document_role}
                    </span>
                    {doc.notice_date && (
                      <span className="text-xs text-slate-500 inline-flex items-center space-x-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>{doc.notice_date}</span>
                      </span>
                    )}
                  </div>

                  {/* Document Title / File Name */}
                  <div className="flex items-start space-x-2.5">
                    <FileCheck2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-1">
                        {doc.file_name}
                      </h4>
                      {doc.notice_type && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {doc.notice_type}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Issuing Authority */}
                  {doc.issuing_authority && (
                    <div className="text-xs text-slate-600 flex items-center space-x-1.5 pt-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{doc.issuing_authority}</span>
                    </div>
                  )}
                </div>

                {/* Footer Actions: Link to Original Notice & Remove Association */}
                <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between">
                  <button
                    onClick={() => setDocumentToRemove(doc)}
                    className="inline-flex items-center space-x-1 text-xs font-semibold text-red-600 hover:text-red-700 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('cases.removeDocButton', 'Remove')}</span>
                  </button>

                  <Link
                    to={`/citizen/notices/${doc.notice_id}`}
                    className="inline-flex items-center space-x-1 text-xs font-bold text-blue-700 hover:text-blue-800 transition-colors"
                  >
                    <span>{t('cases.viewNotice', 'View Original Notice')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Case-Level AI Legal Assistant (Multi-Document Q&A) */}
      <section
        ref={qaSectionRef}
        className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg sm:text-xl font-bold text-[#0F294A]">
                {t('cases.qaTitle', 'Multi-Document AI Legal Assistant')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              {t(
                'cases.qaSubtitle',
                'Ask questions across all evidence documents attached to this case dossier. Answers are grounded in your case evidence and Indian statutory law.'
              )}
            </p>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
              <History className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {t('cases.qaHistoryCount', {
                  count: conversations.length,
                  defaultValue: `${conversations.length} Saved Conversations`,
                })}
              </span>
            </span>
          </div>
        </div>

        {/* Quick Sample Questions */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            {t('cases.qaSuggestedPrompts', 'Suggested Prompts:')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSelectSuggestedPrompt(t('cases.qaSample1'))}
              disabled={isAsking}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 transition-colors text-left"
            >
              "{t('cases.qaSample1')}"
            </button>
            <button
              type="button"
              onClick={() => handleSelectSuggestedPrompt(t('cases.qaSample2'))}
              disabled={isAsking}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 transition-colors text-left"
            >
              "{t('cases.qaSample2')}"
            </button>
            <button
              type="button"
              onClick={() => handleSelectSuggestedPrompt(t('cases.qaSample3'))}
              disabled={isAsking}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 transition-colors text-left"
            >
              "{t('cases.qaSample3')}"
            </button>
          </div>
        </div>

        {/* Question Input Box */}
        <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="case-question-input"
              className="text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              {t('cases.qaInputLabel', 'Your Question')}
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500">
                {t('cases.voiceInputLocaleLabel', 'Speech language:')}
              </span>
              <div
                role="group"
                aria-label={t('cases.voiceInputLocaleLabel', 'Speech language:')}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs"
              >
                {activeSpeechLanguages.map((lang) => {
                  const isActive = speechLangCode === lang.code;
                  const localeTag = mapLanguageToSpeechLocale(lang.code as SupportedLanguageCode);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      disabled={isAsking || speechState === 'starting' || speechState === 'processing'}
                      onClick={() => {
                        clearVoiceError();
                        setSpeechLangCode(lang.code as SupportedLanguageCode);
                      }}
                      aria-pressed={isActive}
                      title={`${lang.name} (${localeTag})`}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors disabled:opacity-50 ${
                        isActive
                          ? 'bg-[#0F294A] text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {lang.nativeName}
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] font-medium text-slate-500">
                {isVoiceSupported
                  ? t('qa.voiceReadyHint', {
                      lang: activeSpeechLangInfo.nativeName,
                      locale: speechLocale,
                      defaultValue: 'Voice input: {{lang}} ({{locale}})',
                    })
                  : t('qa.voiceUnsupportedBadge', 'Voice unavailable in this browser')}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-stretch gap-2.5">
            <textarea
              id="case-question-input"
              rows={3}
              value={questionInput}
              onChange={(e) => {
                setQuestionInput(e.target.value);
                if (qaValidation) setQaValidation(null);
                if (voiceErrorType) clearVoiceError();
              }}
              placeholder={t(
                'cases.qaInputPlaceholder',
                'Ask any question about your case documents or legal rights (in English, ಕನ್ನಡ, or हिन्दी)...'
              )}
              disabled={isAsking}
              className="flex-1 min-w-0 w-full p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white resize-y disabled:bg-slate-100 disabled:text-slate-400"
            />

            <VoiceInputButton
              isSupported={isVoiceSupported}
              isListening={isListening}
              speechState={speechState}
              disabled={isAsking}
              speechLocale={speechLocale}
              languageLabel={activeSpeechLangInfo.nativeName}
              onStart={handleStartVoiceInput}
              onStop={stopListening}
            />
          </div>

          {/* Listening, Processing, Live Interim Transcript, and Voice Error Handling */}
          <VoiceStatusRegion
            isSupported={isVoiceSupported}
            isListening={isListening}
            speechState={speechState}
            interimTranscript={interimTranscript}
            errorType={voiceErrorType}
            speechLocale={speechLocale}
            languageLabel={activeSpeechLangInfo.nativeName}
            waitingHintText={t(
              'cases.voiceInterimWaiting',
              'Speak your case question. Recognized text will appear above so you can review and edit before submitting.'
            )}
            onStop={stopListening}
            onDismissError={clearVoiceError}
          />

          {qaValidation && (
            <p className="text-xs font-semibold text-red-600 flex items-center space-x-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{qaValidation}</span>
            </p>
          )}

          {qaError && (
            <div
              ref={qaErrorRef}
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center space-x-2"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{qaError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500 italic">
              {t(
                'cases.qaLanguageNote',
                'Tip: You can ask questions in English, Kannada (ಕನ್ನಡ), or Hindi (हिन्दी). The AI will answer in the language of your question.'
              )}
            </p>

            <button
              type="button"
              onClick={() => handleAskQuestion()}
              disabled={isAsking || !questionInput.trim()}
              className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all disabled:opacity-50 shrink-0 shadow-xs"
            >
              {isAsking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('cases.qaAnalyzing', 'Analyzing Case Evidence...')}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('cases.qaSubmitButton', 'Ask AI Assistant')}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Q&A Active State / History */}
        {isLoadingHistory && conversations.length === 0 ? (
          <div className="p-8 border border-slate-200 rounded-2xl text-center space-y-3 bg-slate-50/50">
            <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-600 font-medium">
              {t('cases.qaLoadingHistory', 'Loading conversation history...')}
            </p>
          </div>
        ) : conversations.length === 0 && !isAsking ? (
          <div className="p-8 border border-dashed border-slate-300 rounded-2xl text-center space-y-2 bg-slate-50/50">
            <HelpCircle className="w-8 h-8 text-slate-400 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">
              {t('cases.qaEmptyPromptTitle', 'Ask Anything About This Case Dossier')}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t(
                'cases.qaEmptyPromptDesc',
                'The AI assistant will cross-reference all attached notices, company replies, inspection reports, and statutory provisions to synthesize a grounded answer.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {conversations.map((item, idx) => {
              const isLatestCard = idx === conversations.length - 1;
              return (
              <div
                key={item.id || item.query_id || idx}
                ref={isLatestCard ? latestConversationRef : undefined}
                className="bg-slate-50/70 border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xs"
              >
                {/* Card Top Header: Query Number, Saved Badge, Timestamp */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
                      {t('cases.qaQueryNumber', { number: idx + 1, defaultValue: `Query #${idx + 1}` })}
                    </span>
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>{t('cases.qaSavedBadge', 'Saved in Dossier')}</span>
                    </span>
                  </div>

                  {item.created_at && (
                    <div className="flex items-center space-x-1.5 text-slate-500 font-medium text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{new Date(item.created_at).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* Question Row */}
                <div className="flex items-start space-x-3 pt-1">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                    Q
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {t('cases.qaQuestionAsked', 'Your Question')}:
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {item.question}
                    </h3>
                  </div>
                </div>

                {/* AI Answer Content */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-2 text-indigo-800 font-bold text-xs">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>{t('cases.qaAnswerTitle', 'Synthesized Case Analysis')}</span>
                  </div>

                  <TextToSpeechControls
                    itemId={`case-qa-${item.id ?? item.query_id ?? item.response_id ?? item.question}`}
                    text={item.answer || ''}
                  />

                  <div className="bg-white p-5 rounded-xl border border-slate-200 min-w-0">
                    <MarkdownRenderer
                      content={item.answer}
                      documentCitations={(() => {
                        const targets: DocumentCitationTarget[] = [];
                        for (const doc of documents || []) {
                          targets.push({
                            noticeId: doc.notice_id,
                            fileName: doc.file_name,
                            documentRole: doc.document_role,
                          });
                        }
                        for (const src of item.document_sources || []) {
                          targets.push({
                            noticeId: src.notice_id,
                            fileName: src.file_name,
                            documentRole: src.document_role,
                          });
                        }
                        return targets;
                      })()}
                      onLegalSourceClick={() => {
                        scrollElementIntoView(
                          document.getElementById(
                            `case-legal-sources-${item.id || item.query_id || idx}`
                          ),
                          'center'
                        );
                      }}
                      emptyFallback={
                        <span className="italic text-slate-400 text-sm">
                          No answer generated.
                        </span>
                      }
                    />
                  </div>
                </div>

                {/* Official Legal Disclaimer */}
                <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start space-x-2.5">
                  <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {t(
                      'cases.qaDisclaimer',
                      'Informational AI Analysis: This synthesis is based on case documents and statutory legal knowledge. It is for civic empowerment and does not constitute formal legal advice or representation.'
                    )}
                  </p>
                </div>

                {/* Sources Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* Case Documents Cited */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-teal-700" />
                        <span>{t('cases.qaSourcesCaseDocs', 'Case Evidence Documents Cited')}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 px-2 py-0.5 rounded bg-slate-100">
                        {item.document_sources?.length || 0}
                      </span>
                    </div>

                    {!item.document_sources || item.document_sources.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        {t('cases.qaNoDocsCited', 'No specific document sources were cited for this query.')}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {item.document_sources.map((doc, docIdx) => (
                          <div
                            key={docIdx}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs flex items-center justify-between"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-bold text-slate-800 truncate">
                                {doc.file_name}
                              </p>
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 mt-1">
                                {doc.document_role}
                              </span>
                            </div>
                            <Link
                              to={`/citizen/notices/${doc.notice_id}`}
                              className="text-blue-700 hover:text-blue-800 shrink-0 font-bold text-[11px] flex items-center space-x-0.5"
                            >
                              <span>#{doc.notice_id}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Statutory Legal Sources Cited */}
                  <div
                    id={`case-legal-sources-${item.id || item.query_id || idx}`}
                    className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                        <Scale className="w-3.5 h-3.5 text-indigo-700" />
                        <span>{t('cases.qaSourcesStatutes', 'Statutory Legal Sources Cited')}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 px-2 py-0.5 rounded bg-slate-100">
                        {item.legal_sources?.length || 0}
                      </span>
                    </div>

                    {!item.legal_sources || item.legal_sources.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        {t('cases.qaNoStatutesCited', 'No specific statutory sections were cited for this query.')}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {item.legal_sources.map((src, srcIdx) => (
                          <div
                            key={srcIdx}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1"
                          >
                            <p className="font-bold text-slate-800">
                              {src.document_title}
                            </p>
                            <div className="flex items-center space-x-2 text-[11px] text-indigo-700 font-semibold">
                              <span className="bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                {src.section_number}
                              </span>
                              {src.page_number && (
                                <span className="text-slate-400">Page {src.page_number}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              );
            })}

            {isAsking && (
              <div
                ref={pendingQuestionRef}
                className="bg-indigo-50/40 border border-indigo-200 rounded-2xl p-6 sm:p-7 space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-indigo-200/70 pb-3 text-xs">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {t('cases.qaQueryNumber', {
                      number: conversations.length + 1,
                      defaultValue: `Query #${conversations.length + 1}`,
                    })}
                  </span>
                </div>

                {pendingQuestion && (
                  <div className="flex items-start space-x-3 pt-1">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                      Q
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                        {t('cases.qaQuestionAsked', 'Your Question')}:
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5 break-words">
                        {pendingQuestion}
                      </h3>
                    </div>
                  </div>
                )}

                <div className="p-6 bg-white/80 border border-indigo-200/80 rounded-xl text-center space-y-2.5 animate-pulse">
                  <Loader2 className="w-7 h-7 text-indigo-600 animate-spin mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800">
                    {t('cases.qaAnalyzing', 'Analyzing Case Evidence...')}
                  </h4>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Scanning attached case evidence, retrieving relevant statutory knowledge chunks, and synthesizing multi-document findings.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Edit Case Modal Dialog */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-300 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <Edit3 className="w-5 h-5 text-blue-300" />
                <h3 className="text-base font-bold">
                  {t('cases.modalEditTitle', 'Edit Case Dossier')}
                </h3>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-300 hover:text-white transition-colors"
                disabled={updateMutation.isPending}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Title Field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldTitle', 'Case Title')}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>

              {/* Status Field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldStatus', 'Case Status')}
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                >
                  <option value="active">{t('cases.statusActive', 'Active')}</option>
                  <option value="closed">{t('cases.statusClosed', 'Closed')}</option>
                  <option value="pending">{t('cases.statusPending', 'Pending')}</option>
                </select>
              </div>

              {/* Legal Domain */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldDomain', 'Legal Domain')}
                </label>
                <select
                  value={editDomain}
                  onChange={(e) => setEditDomain(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                >
                  <option value="">
                    {t('cases.fieldDomainSelect', 'Select a legal domain')}
                  </option>
                  <option value="Consumer Protection">
                    {t('cases.domainConsumer', 'Consumer Protection')}
                  </option>
                  <option value="Property & Land">
                    {t('cases.domainProperty', 'Property & Land')}
                  </option>
                  <option value="Family & Matrimonial">
                    {t('cases.domainFamily', 'Family & Matrimonial')}
                  </option>
                  <option value="Labour & Employment">
                    {t('cases.domainLabour', 'Labour & Employment')}
                  </option>
                  <option value="Civil Dispute">
                    {t('cases.domainCivil', 'Civil Dispute')}
                  </option>
                  <option value="Criminal & Police">
                    {t('cases.domainCriminal', 'Criminal & Police')}
                  </option>
                  <option value="Commercial & Contracts">
                    {t('cases.domainCommercial', 'Commercial & Contracts')}
                  </option>
                  <option value="Other Legal Matter">
                    {t('cases.domainOther', 'Other Legal Matter')}
                  </option>
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.fieldDescription', 'Case Description')}
                </label>
                <textarea
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 resize-none"
                />
              </div>

              {/* Buttons */}
              <div className="pt-2 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={updateMutation.isPending}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  {t('cases.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all disabled:opacity-70"
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('cases.saving', 'Saving...')}</span>
                    </>
                  ) : (
                    <span>{t('cases.saveChanges', 'Save Changes')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Attach Document Modal Dialog */}
      {isAttachModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-300 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5">
                <Paperclip className="w-5 h-5 text-blue-300" />
                <div>
                  <h3 className="text-base font-bold">
                    {t('cases.modalAttachTitle', 'Attach Document to Case Dossier')}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {t(
                      'cases.modalAttachSubtitle',
                      'Select an uploaded legal notice from your vault and assign its role in this dispute.'
                    )}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAttachModalOpen(false)}
                className="text-slate-300 hover:text-white transition-colors"
                disabled={attachMutation.isPending}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAttachSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {attachError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{attachError}</span>
                </div>
              )}

              {/* Document Role Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.selectRole', 'Designated Document Role')}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 bg-white"
                >
                  <option value="Primary Notice">
                    {t('cases.rolePrimaryNotice', 'Primary Notice')}
                  </option>
                  <option value="Company Reply">
                    {t('cases.roleCompanyReply', 'Company Reply')}
                  </option>
                  <option value="Inspection Report">
                    {t('cases.roleInspectionReport', 'Inspection Report')}
                  </option>
                  <option value="Invoice or Receipt">
                    {t('cases.roleInvoiceReceipt', 'Invoice or Receipt')}
                  </option>
                  <option value="Supporting Document">
                    {t('cases.roleSupportingDocument', 'Supporting Evidence')}
                  </option>
                  <option value="Other Legal Record">
                    {t('cases.roleOther', 'Other Legal Record')}
                  </option>
                </select>
              </div>

              {/* Document Selection List */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('cases.selectNotice', 'Select Document')}{' '}
                  <span className="text-red-500">*</span>
                </label>

                {isLoadingUserNotices ? (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200">
                    <Loader2 className="w-6 h-6 text-blue-600 animate-spin mx-auto mb-2" />
                    <p className="text-xs text-slate-500">Loading notices from your vault...</p>
                  </div>
                ) : availableNotices.length === 0 ? (
                  <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-3">
                    <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {t('cases.noAvailableNotices', 'No Unattached Notices Available')}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {t(
                          'cases.noAvailableNoticesDesc',
                          'All notices in your vault are already linked to this case dossier, or you have not uploaded any notices yet.'
                        )}
                      </p>
                    </div>
                    <Link
                      to="/citizen/notices?action=upload"
                      className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-700 hover:text-blue-800 underline"
                    >
                      <span>{t('cases.goToUploadNotice', 'Upload New Notice to Vault')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {availableNotices.map((notice) => {
                      const isSelected = selectedNoticeId === notice.id;
                      return (
                        <div
                          key={notice.id}
                          onClick={() => setSelectedNoticeId(notice.id)}
                          className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-start space-x-3 min-w-0">
                            <div
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {notice.file_name}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
                                {notice.notice_type && (
                                  <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700">
                                    {notice.notice_type}
                                  </span>
                                )}
                                {notice.issuing_authority && (
                                  <span className="truncate max-w-[150px]">
                                    {notice.issuing_authority}
                                  </span>
                                )}
                                {notice.notice_date && (
                                  <span>{notice.notice_date}</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-slate-400 shrink-0 ml-2">
                            #{notice.id}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(false)}
                  disabled={attachMutation.isPending}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  {t('cases.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={
                    attachMutation.isPending ||
                    !selectedNoticeId ||
                    availableNotices.length === 0
                  }
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-[#0F294A] hover:bg-[#1B4D89] text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {attachMutation.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('cases.attaching', 'Attaching...')}</span>
                    </>
                  ) : (
                    <span>{t('cases.confirmAttach', 'Attach to Case')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Remove Document Confirmation Dialog */}
      {documentToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-300 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {t('cases.modalRemoveTitle', 'Remove Document from Case')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  'cases.modalRemoveWarning',
                  'Removing this document will disconnect it from this case dossier. The original uploaded notice will remain completely safe in your Notice Vault.'
                )}
              </p>

              {/* Document Snippet */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-left space-y-1">
                <p className="text-xs font-bold text-slate-800 truncate">
                  {documentToRemove.file_name}
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Role: <strong>{documentToRemove.document_role}</strong></span>
                  <span>Notice #{documentToRemove.notice_id}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setDocumentToRemove(null)}
                disabled={removeMutation.isPending}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {t('cases.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => removeMutation.mutate(documentToRemove.notice_id)}
                disabled={removeMutation.isPending}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all disabled:opacity-70"
              >
                {removeMutation.isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('cases.removing', 'Removing...')}</span>
                  </>
                ) : (
                  <span>{t('cases.confirmRemove', 'Yes, Remove Document')}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Delete Case Confirmation Dialog */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-300 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {t('cases.deleteConfirmTitle', 'Delete Case Dossier')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  'cases.deleteConfirmMsg',
                  'Are you sure you want to delete this case dossier? Document associations in this case will be removed, but your original notices will remain safe in your Notice vault.'
                )}
              </p>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={deleteMutation.isPending}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {t('cases.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all disabled:opacity-70"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('cases.deleting', 'Deleting...')}</span>
                  </>
                ) : (
                  <span>{t('cases.deleteButtonConfirm', 'Yes, Delete Case')}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
