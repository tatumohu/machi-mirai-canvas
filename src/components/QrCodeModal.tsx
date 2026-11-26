import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { getCooperativeSpotLabel } from '../data/municipalities';
import { ArStamp, Post } from '../types/app';

interface ScannableQrSvgData {
  viewSize: number;
  pathD: string;
}

function buildScannableQrSvgData(url: string): ScannableQrSvgData {
  const qr = QRCode.create(url || 'https://machi-mirai-canvas.app', {
    errorCorrectionLevel: 'M',
  });
  const count = qr.modules.size;
  const quiet = 4;
  const parts: string[] = [];
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.modules.get(y, x)) {
        parts.push(`M${x + quiet},${y + quiet}h1v1h-1z`);
      }
    }
  }
  return {
    viewSize: count + quiet * 2,
    pathD: parts.join(''),
  };
}

/* ==================== AR起動用QRコードモーダル ==================== */
interface QrCodeModalProps {
  post: Post | null;
  onClose: () => void;
  onScanQrToAr: (post: Post) => void;
  onShowToast: (msg: string) => void;
}

export function QrCodeModal({
  post,
  onClose,
  onScanQrToAr,
  onShowToast,
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (!post) return '';
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://machi-mirai-canvas.app';
    return `${origin}/?arSpot=${encodeURIComponent(post.id)}&fromQr=1`;
  }, [post]);

  const qrSvg = useMemo(() => buildScannableQrSvgData(shareUrl), [shareUrl]);

  useEffect(() => {
    if (!post) return;
    document.body.classList.add('qr-print-active');
    return () => {
      document.body.classList.remove('qr-print-active');
    };
  }, [post]);

  if (!post) return null;

  const badge = getCooperativeSpotLabel(post.arStatus);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onShowToast('QRコードのAR起動URLをコピーしました');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onShowToast('URLのコピーに失敗しました');
    }
  };

  return (
    <div
      id="qr-code-modal"
      className="fixed inset-0 bg-black/55 z-[60] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        id="qr-print-card"
        className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-emerald-300 overflow-hidden"
      >
        <div className="px-5 py-4 bg-emerald-800 text-white flex items-center justify-between shrink-0">
          <h3 className="text-base sm:text-lg font-bold flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-amber-300 shrink-0" />
            <span className="truncate">
              <span className="hidden sm:inline print:inline">未来まちキャンバス ｜ </span>
              AR起動用QRコード
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-emerald-700 text-white cursor-pointer print:hidden"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="qr-print-body" className="p-5 overflow-y-auto space-y-4 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">
            <ShieldCheck className="w-4 h-4 text-indigo-700" />
            {badge.icon} {badge.badgeText}
          </div>

          <div>
            <div className="text-xs font-bold text-stone-500">
              📍 {post.municipality} {post.location?.spotName ? `・${post.location.spotName}` : ''}
            </div>
            <h4 className="text-base print:text-lg font-bold text-stone-900 mt-1">{post.title}</h4>
          </div>

          <div className="bg-stone-50 p-5 print:p-6 rounded-2xl border-2 border-emerald-200 inline-block">
            <svg
              id="qr-code-svg"
              viewBox={`0 0 ${qrSvg.viewSize} ${qrSvg.viewSize}`}
              className="w-48 h-48 print:w-60 print:h-60 mx-auto bg-white rounded-xl border border-stone-200"
              shapeRendering="crispEdges"
              role="img"
              aria-label="現地AR起動用QRコード"
            >
              <rect width={qrSvg.viewSize} height={qrSvg.viewSize} fill="#FFFFFF" />
              <path d={qrSvg.pathD} fill="#000000" />
            </svg>
            <p className="text-xs print:text-sm font-bold text-emerald-900 mt-3 leading-relaxed">
              スマホのカメラでQRコードを読み込むとAR映像が表示され、
              <br />
              スタンプ帳に自動でスタンプが押されます！
            </p>
          </div>

          {/* QR読み込み → AR映像起動＆スタンプ押印（印刷時は非表示） */}
          <button
            type="button"
            id="qr-scan-launch-ar-btn"
            onClick={() => onScanQrToAr(post)}
            className="w-full py-3.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow-md flex items-center justify-center gap-2 text-sm sm:text-base transition cursor-pointer print:hidden"
          >
            <Camera className="w-5 h-5" />
            このQRを読み込んでAR映像を表示する
          </button>

          {post.arStatus?.viewpointNote && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 text-left">
              <strong>安全な鑑賞位置：</strong>
              {post.arStatus.viewpointNote}（私有地には入らず公道からご覧ください）
            </div>
          )}

          <div className="flex items-center gap-2 bg-stone-100 rounded-xl px-3 py-2 text-xs text-stone-600 font-mono">
            <span className="truncate print:whitespace-normal print:break-all flex-1 text-left">
              {shareUrl}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 font-sans font-bold text-stone-800 hover:bg-stone-50 flex items-center gap-1 shrink-0 cursor-pointer print:hidden"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'コピー済' : 'コピー'}
            </button>
          </div>

          <div className="flex gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" /> 案内板用に印刷
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-sm cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 未来応援スタンプ帳モーダル（特典なし・スタンプ帳専用） ==================== */
interface StampCardModalProps {
  isOpen: boolean;
  stamps: ArStamp[];
  onClose: () => void;
}

export function StampCardModal({
  isOpen,
  stamps,
  onClose,
}: StampCardModalProps) {
  if (!isOpen) return null;

  const emptySlotsCount = Math.max(0, 6 - stamps.length);

  return (
    <div
      id="stamp-card-modal"
      className="fixed inset-0 bg-black/55 z-[60] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl border-2 border-amber-300 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between shrink-0">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Ticket className="w-6 h-6" /> 未来応援スタンプ帳
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* スタンプ台紙 */}
          <div className="bg-amber-50 rounded-2xl p-4 border-2 border-amber-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-950 text-base flex items-center gap-1.5">
                <Sparkles className="w-5 h-5 text-amber-600" />
                集めた未来応援スタンプ
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-600 text-white font-bold text-sm">
                {stamps.length} 個
              </span>
            </div>

            {stamps.length === 0 ? (
              <div className="text-sm text-amber-950/90 bg-white/90 rounded-xl p-4 border border-amber-200 space-y-1.5">
                <p className="font-bold">まだスタンプが押されていません</p>
                <p className="text-xs text-stone-600 leading-relaxed">
                  未来キャンバス協力スポットのQRコードを読み込んでAR映像を表示すると、このスタンプ帳に自動でスタンプが押されます！
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {stamps.map((st) => (
                  <div
                    key={st.postId}
                    className="bg-white rounded-xl p-3 border-2 border-amber-300 flex items-center gap-3 shadow-sm"
                  >
                    <div className="w-11 h-11 rounded-full bg-emerald-700 text-white flex flex-col items-center justify-center font-bold shrink-0 border-2 border-emerald-200 shadow-inner">
                      <span className="text-sm leading-none">済</span>
                      <span className="text-[9px] leading-none mt-0.5 text-emerald-100">AR</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-stone-500 truncate">
                        📍 {st.municipality}
                      </div>
                      <div className="text-xs font-bold text-emerald-900 truncate">
                        {st.spotName}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">{st.stampedAt}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* スタンプ台紙の空き枠 */}
            {emptySlotsCount > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                  <div
                    key={`empty-slot-${idx}`}
                    className="h-16 rounded-xl border-2 border-dashed border-amber-300/80 bg-white/50 flex flex-col items-center justify-center text-amber-700/50 text-[11px] font-bold"
                  >
                    <QrCode className="w-4 h-4 mb-0.5 opacity-60" />
                    <span>ARで押印</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 text-xs text-stone-600 leading-relaxed">
            <strong className="text-stone-800">スタンプの貯め方：</strong>
            各地の未来キャンバス協力スポットにあるQRコードを読み込み、AR映像を表示すると自動でスタンプが1つ押されます。AR画面ではタブで投稿されたプロジェクトの画像を切り替えて見比べることもできます。
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-bold rounded-xl text-sm cursor-pointer transition"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
