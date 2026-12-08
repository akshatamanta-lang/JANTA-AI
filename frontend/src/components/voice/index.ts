// Voice assistance components and hooks export module
export {
  useSpeechRecognition,
  mapLanguageToSpeechLocale,
  type SpeechLocale,
  type SpeechLifecycleState,
  type SpeechErrorType,
  type UseSpeechRecognitionOptions,
  type UseSpeechRecognitionResult,
} from './useSpeechRecognition';
export { VoiceInputButton, VoiceStatusRegion } from './VoiceInputControls';
export {
  useTextToSpeech,
  stopAllSpeech,
  detectResponseSpeechLanguage,
  cleanTextForSpeech,
  findMatchingVoice,
  validateSpeechRate,
  setSharedSpeechRate,
  DEFAULT_TTS_SPEECH_RATE,
  TTS_SPEED_STORAGE_KEY,
  TTS_SPEECH_SPEED_OPTIONS,
  type TtsStatus,
  type TtsErrorType,
  type TtsSpeechRate,
  type TtsSpeechSpeedOption,
  type VoiceAvailabilityInfo,
  type UseTextToSpeechResult,
} from './useTextToSpeech';
export {
  TextToSpeechControls,
  type TextToSpeechControlsProps,
} from './TextToSpeechControls';
