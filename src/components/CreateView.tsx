import { ChangeEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PostType } from '../types/app';
import { LocationPinPicker } from './LocationPinPicker';

interface CreateViewProps {
  currentMunicipality: string;
  postType: PostType;
  baseImageDataUrl: string | null;
  generatedImageUrl: string | null;
  aiQuickPrompt: string;
  title: string;
  description: string;
  spotName: string;
  spotLat: number | null;
  spotLng: number | null;
  designateAsCoop: boolean;
  ownerConfirmed: boolean;
  recordingId: string | null;
  onSelectPostType: (type: PostType) => void;
  onUploadBaseImage: (dataUrl: string) => void;
  onClearBaseImage: () => void;
  onClearGeneratedImage: () => void;
  onChangeAiQuickPrompt: (val: string) => void;
  onChangeTitle: (val: string) => void;
  onChangeDescription: (val: string) => void;
  onChangeSpotName: (val: string) => void;
  onSetSpotPin: (lat: number, lng: number, suggestedName?: string) => void;
  onClearSpotPin: () => void;
  onChangeDesignateAsCoop: (val: boolean) => void;
  onChangeOwnerConfirmed: (val: boolean) => void;
  onDetectCurrentLocation: () => void;
  onOpenAiStudio: () => void;
  onStartAiFromQuickPrompt: () => void;
  onToggleVoice: (fieldId: string, onTranscript: (text: string) => void) => void;
  onPublish: () => void;
}

export function CreateView({
  currentMunicipality,
  postType,
  baseImageDataUrl,
  generatedImageUrl,
  aiQuickPrompt,
  title,
  description,
  spotName,
  spotLat,
  spotLng,
  designateAsCoop,
  ownerConfirmed,
  recordingId,
  onSelectPostType,
  onUploadBaseImage,
  onClearBaseImage,
  onClearGeneratedImage,
  onChangeAiQuickPrompt,
  onChangeTitle,
  onChangeDescription,
  onChangeSpotName,
  onSetSpotPin,
  onClearSpotPin,
  onChangeDesignateAsCoop,
  onChangeOwnerConfirmed,
  onDetectCurrentLocation,
  onOpenAiStudio,
  onStartAiFromQuickPrompt,
  onToggleVoice,
  onPublish,
}: CreateViewProps) {
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadBaseImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <section className="divide-y divide-stone-200/80 bg-white">
      {/* 投稿の種類（コンパクトな2択トグル） */}
      <div className="px-4 sm:px-5 py-4 space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectPostType('future')}
            className={`p-3 rounded-2xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
              postType === 'future'
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <div className={`p-2 rounded-xl shrink-0 ${postType === 'future' ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-500'}`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="font-bold text-sm">未来の姿</div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPostType('issue')}
            className={`p-3 rounded-2xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
              postType === 'issue'
                ? 'border-amber-500 bg-amber-50/70 text-amber-950'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <div className={`p-2 rounded-xl shrink-0 ${postType === 'issue' ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-500'}`}>
              <Camera className="w-4 h-4" />
            </div>
            <div className="font-bold text-sm">課題・困りごと</div>
          </button>
        </div>
      </div>

      {/* 画像（写真 / AI作成） */}
      <div className="px-4 sm:px-5 py-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-stone-500">画像</span>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-200 hover:border-emerald-600 rounded-full font-bold text-xs text-stone-700 transition">
              <ImagePlus className="w-3.5 h-3.5 text-emerald-700" />
              <span>写真を選ぶ</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            <button
              type="button"
              onClick={onOpenAiStudio}
              className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>AIスタジオ</span>
            </button>
          </div>
        </div>

        {baseImageDataUrl && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-500">現在の写真</span>
              <button
                type="button"
                onClick={onClearBaseImage}
                className="text-xs font-bold text-stone-400 hover:text-red-600 cursor-pointer"
              >
                外す
              </button>
            </div>
            <img
              src={baseImageDataUrl}
              alt="現在の場所の写真"
              className="max-h-52 rounded-2xl border border-stone-200 object-cover"
            />
          </div>
        )}

        {/* AIクイック生成 */}
        <div className="space-y-2.5">
          {generatedImageUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-800 text-xs flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> AI生成画像
                </span>
                <div className="flex items-center gap-3 text-xs font-bold">
                  <button
                    type="button"
                    onClick={onOpenAiStudio}
                    className="text-emerald-700 hover:underline cursor-pointer"
                  >
                    修正
                  </button>
                  <button
                    type="button"
                    onClick={onClearGeneratedImage}
                    className="text-stone-400 hover:text-red-600 cursor-pointer"
                  >
                    外す
                  </button>
                </div>
              </div>
              <img
                src={generatedImageUrl}
                alt="選択中の未来図"
                className="w-full max-h-80 object-cover rounded-2xl border border-emerald-200"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
            <div className="relative flex-1 flex items-end">
              <textarea
                rows={2}
                value={aiQuickPrompt}
                onChange={(e) => onChangeAiQuickPrompt(e.target.value)}
                placeholder="AIで描きたいイメージ（例：木のぬくもりがあるカフェ）"
                className="w-full pl-3.5 pr-11 py-2.5 rounded-2xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm bg-stone-50/70 resize-y"
              />
              <button
                type="button"
                onClick={() =>
                  onToggleVoice('ai-prompt-input', (txt) =>
                    onChangeAiQuickPrompt(aiQuickPrompt ? `${aiQuickPrompt} ${txt}` : txt)
                  )
                }
                title="音声入力"
                aria-label="声で入力"
                className={`absolute right-2 bottom-2 p-2 rounded-full bg-white hover:bg-emerald-50 text-stone-500 transition cursor-pointer ${
                  recordingId === 'ai-prompt-input' ? 'mic-recording' : ''
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onStartAiFromQuickPrompt}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full flex items-center justify-center gap-1.5 text-sm shrink-0 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>AIで生成</span>
            </button>
          </div>
        </div>
      </div>

      {/* タイトル・内容・場所 */}
      <div className="px-4 sm:px-5 py-4 space-y-4">
        <div>
          <label
            htmlFor="post-title-input"
            className="block text-xs font-bold text-stone-500 mb-1"
          >
            タイトル
          </label>
          <div className="relative flex items-center">
            <input
              id="post-title-input"
              type="text"
              value={title}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="例：駅前通りの空き家を縁側カフェに"
              className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm sm:text-base"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('post-title-input', (txt) =>
                  onChangeTitle(title ? `${title} ${txt}` : txt)
                )
              }
              title="音声入力"
              aria-label="タイトルを声で入力"
              className={`absolute right-2 p-1.5 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-600 transition cursor-pointer ${
                recordingId === 'post-title-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="post-desc-input"
            className="block text-xs font-bold text-stone-500 mb-1"
          >
            内容
          </label>
          <div className="relative">
            <textarea
              id="post-desc-input"
              rows={3}
              value={description}
              onChange={(e) => onChangeDescription(e.target.value)}
              placeholder="どんな場所にしたいか自由にお書きください"
              className="w-full p-3.5 pr-11 rounded-xl border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm sm:text-base"
            />
            <button
              type="button"
              onClick={() =>
                onToggleVoice('post-desc-input', (txt) =>
                  onChangeDescription(description ? `${description} ${txt}` : txt)
                )
              }
              title="音声入力"
              aria-label="内容を声で入力"
              className={`absolute right-2 top-2 p-1.5 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-600 transition cursor-pointer ${
                recordingId === 'post-desc-input' ? 'mic-recording' : ''
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <LocationPinPicker
          currentMunicipality={currentMunicipality}
          spotName={spotName}
          spotLat={spotLat}
          spotLng={spotLng}
          recordingId={recordingId}
          onChangeSpotName={onChangeSpotName}
          onSetPin={onSetSpotPin}
          onClearPin={() => {
            onClearSpotPin();
            onChangeDesignateAsCoop(false);
            onChangeOwnerConfirmed(false);
          }}
          onDetectCurrentLocation={onDetectCurrentLocation}
          onToggleVoice={onToggleVoice}
        />

        {spotLat !== null && spotLng !== null && (
          <div className="bg-indigo-50/50 border border-indigo-200/80 rounded-2xl p-3 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={designateAsCoop}
                onChange={(e) => {
                  onChangeDesignateAsCoop(e.target.checked);
                  if (!e.target.checked) onChangeOwnerConfirmed(false);
                }}
                className="w-4 h-4 accent-indigo-700 shrink-0"
              />
              <span className="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                協力スポットに指定（AR公開・持ち主のみ）
              </span>
            </label>

            {designateAsCoop && (
              <label className="flex items-start gap-2 cursor-pointer select-none bg-white rounded-xl p-2.5 border border-indigo-200/80 ml-5">
                <input
                  type="checkbox"
                  checked={ownerConfirmed}
                  onChange={(e) => onChangeOwnerConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-indigo-700 shrink-0"
                />
                <span className="text-xs font-bold text-stone-700">
                  この場所の持ち主（または管理権限者）であることを確認しました
                </span>
              </label>
            )}
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={onPublish}
            className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-base rounded-full flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>投稿する</span>
          </button>
        </div>
      </div>
    </section>
  );
}
