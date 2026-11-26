import { useState } from 'react';
import { CheckCircle2, KeyRound, Map as MapIcon, X } from 'lucide-react';

interface GoogleMapsApiKeyModalProps {
  isOpen: boolean;
  currentKey: string;
  onClose: () => void;
  onSaveKey: (key: string) => void;
}

export function GoogleMapsApiKeyModal({
  isOpen,
  currentKey,
  onClose,
  onSaveKey,
}: GoogleMapsApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(currentKey);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/55 z-[70] flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-emerald-950 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-700" />
            Google Maps / Street View APIキー設定
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-emerald-100 text-stone-600 cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs sm:text-sm text-stone-700 space-y-1.5">
            <div className="font-bold text-stone-900 flex items-center gap-1.5">
              <MapIcon className="w-4 h-4 text-emerald-700" />
              Google Maps JavaScript API 連携
            </div>
            <p>
              Google Cloud Console で取得した APIキー（<strong>Maps JavaScript API</strong> および{' '}
              <strong>Street View API</strong> を有効化）を入力すると、本物の{' '}
              <strong>Googleマップ</strong> および <strong>360° Googleストリートビュー</strong>{' '}
              に切り替わります。
            </p>
            <p className="text-stone-500 text-xs">
              ※ `.env` の <code>VITE_GOOGLE_MAPS_API_KEY</code> でも設定できます。キー未設定時はモダン3D地図＋実写パノラマモードで動作します。
            </p>
          </div>

          <div>
            <label
              htmlFor="gmaps-key-input"
              className="block text-sm font-bold text-stone-800 mb-1.5"
            >
              Google Maps APIキー
            </label>
            <input
              id="gmaps-key-input"
              type="text"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-emerald-600 focus:outline-none font-mono text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveKey(draftKey.trim());
                onClose();
              }}
              className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-full text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              保存して地図へ反映する
            </button>
            {currentKey && (
              <button
                type="button"
                onClick={() => {
                  setDraftKey('');
                  onSaveKey('');
                  onClose();
                }}
                className="px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-full text-sm cursor-pointer"
              >
                解除
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
