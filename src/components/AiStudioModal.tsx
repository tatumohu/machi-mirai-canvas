import { useEffect, useRef } from 'react';
import { Check, Mic, Sparkles, X } from 'lucide-react';
import { AiStudioContext, StudioSession } from '../types/app';

interface AiStudioModalProps {
  isOpen: boolean;
  context: AiStudioContext;
  session: StudioSession;
  isGenerating: boolean;
  promptText: string;
  referenceImageUrl: string | null;
  referenceCaption: string;
  recordingId: string | null;
  onChangePrompt: (val: string) => void;
  onSubmitPrompt: () => void;
  onSelectMessageImage: (msgId: string) => void;
  onConfirmImage: () => void;
  onClose: () => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
}

export function AiStudioModal({
  isOpen,
  context,
  session,
  isGenerating,
  promptText,
  referenceImageUrl,
  referenceCaption,
  recordingId,
  onChangePrompt,
  onSubmitPrompt,
  onSelectMessageImage,
  onConfirmImage,
  onClose,
  onToggleVoice,
}: AiStudioModalProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, session.uiMessages.length, isGenerating]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/65 z-[60] flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full h-[92dvh] flex flex-col shadow-2xl border-2 border-emerald-300 overflow-hidden">
        {/* モーダルヘッダー */}
        <div className="px-4 sm:px-6 py-3.5 bg-emerald-800 text-white flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
            <h3 className="text-base sm:text-xl font-bold truncate">
              {context === 'post' ? 'AIで未来の絵をつくる' : 'AIで提案の絵をつくる'}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {session.generatedImageUrl && (
              <button
                type="button"
                onClick={onConfirmImage}
                className="px-4 sm:px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow flex items-center gap-1.5 text-sm sm:text-base transition cursor-pointer"
              >
                <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>使う</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-emerald-700 text-white shrink-0 cursor-pointer"
              aria-label="閉じる"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* チャットタイムライン */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-stone-50"
        >
          <div className="max-w-3xl mx-auto space-y-5">
            {/* 初回挨拶＆参照写真 */}
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                AI
              </div>
              <div className="bg-white border border-stone-200 rounded-2xl rounded-tl-sm p-4 shadow-sm max-w-2xl space-y-3">
                <p className="text-stone-800 text-base">
                  どんな未来の風景にしたいですか？下の入力欄に書いて「作成」を押してください。何度でも修正できます。
                </p>
                {referenceImageUrl && (
                  <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-800 block">
                      📷 {referenceCaption}
                    </span>
                    <img
                      src={referenceImageUrl}
                      alt="元の画像"
                      className="max-h-48 rounded-lg object-cover border border-stone-200"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 対話メッセージ一覧 */}
            {session.uiMessages.map((msg) => {
              if (msg.sender === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="bg-emerald-700 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm max-w-xl whitespace-pre-wrap text-base leading-relaxed">
                      {msg.text.trim()}
                    </div>
                  </div>
                );
              }

              const isSelected = Boolean(
                msg.imageUrl && session.selectedMessageId === msg.id
              );

              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                    AI
                  </div>
                  <div className="flex-1 max-w-2xl space-y-2.5">
                    <div
                      className={`border rounded-2xl rounded-tl-sm p-4 shadow-sm text-base leading-relaxed whitespace-pre-wrap ${
                        msg.isError
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : 'bg-white border-stone-200 text-stone-800'
                      }`}
                    >
                      {msg.text.trim()}
                    </div>

                    {msg.imageUrl && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectMessageImage(msg.id)}
                          className={`relative flex-1 rounded-2xl overflow-hidden border-4 cursor-pointer transition bg-white ${
                            isSelected
                              ? 'border-amber-500 shadow-lg'
                              : 'border-white shadow hover:border-amber-300'
                          }`}
                        >
                          <img
                            src={msg.imageUrl}
                            alt="AI生成未来図"
                            className="w-full max-h-[420px] object-contain bg-stone-100"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectMessageImage(msg.id)}
                          aria-label="この画像を選択"
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border-4 flex items-center justify-center shrink-0 transition shadow-sm cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500 border-amber-500 text-white scale-105'
                              : 'bg-white border-stone-300 hover:border-amber-400'
                          }`}
                        >
                          {isSelected && <Check className="w-6 h-6 stroke-[3]" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* 生成中ローディング */}
            {isGenerating && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                  AI
                </div>
                <div className="bg-white border border-emerald-200 rounded-2xl rounded-tl-sm p-4 shadow-sm flex items-center gap-3 text-emerald-900 font-bold">
                  <div className="w-5 h-5 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
                  <span>未来の絵を描いています...</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* フッター入力バー */}
        <div className="p-3.5 sm:p-5 bg-white border-t-2 border-stone-200 shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
              <div className="relative flex-1 flex items-end">
                <textarea
                  rows={2}
                  value={promptText}
                  onChange={(e) => onChangePrompt(e.target.value)}
                  placeholder={
                    '要望を入力（Enterで改行）\n例：カフェを寿司屋に変更してください'
                  }
                  className="w-full pl-4 pr-12 py-3 rounded-2xl border-2 border-emerald-300 focus:border-emerald-600 focus:outline-none text-base bg-white resize-y"
                />
                <button
                  type="button"
                  onClick={() =>
                    onToggleVoice('studio-modal-prompt-input', (txt) =>
                      onChangePrompt(promptText ? `${promptText} ${txt}` : txt)
                    )
                  }
                  title="声で入力"
                  aria-label="要望を声で入力"
                  className={`absolute right-2.5 bottom-2.5 p-2 rounded-xl bg-stone-100 hover:bg-emerald-100 text-stone-700 transition cursor-pointer ${
                    recordingId === 'studio-modal-prompt-input' ? 'mic-recording' : ''
                  }`}
                >
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={onSubmitPrompt}
                className="px-6 py-3.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold rounded-2xl shadow flex items-center justify-center gap-2 text-base shrink-0 transition cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                <span>作成</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
