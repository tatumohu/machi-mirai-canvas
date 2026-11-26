import { useCallback, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export function useVoiceInput(showToast: (message: string) => void) {
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const toggleVoiceInput = useCallback(
    (fieldId: string, onTranscript: (transcript: string) => void) => {
      const w = window as unknown as WindowWithSpeech;
      const SpeechRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;

      if (!SpeechRecognition) {
        showToast('お使いのブラウザは音声入力に対応していません');
        return;
      }

      if (recognitionRef.current) {
        recognitionRef.current.stop();
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.lang = 'ja-JP';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognitionRef.current = recognition;
      setRecordingId(fieldId);
      showToast('お話しください...');

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
        }
      };

      recognition.onerror = () => {
        showToast('音声を聞き取れませんでした');
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setRecordingId(null);
      };

      try {
        recognition.start();
      } catch {
        recognitionRef.current = null;
        setRecordingId(null);
        showToast('音声入力を開始できませんでした');
      }
    },
    [showToast]
  );

  return { recordingId, toggleVoiceInput };
}
