const GM_KEY_STORAGE = 'machi_mirai_google_maps_api_key';

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any;
    gm_authFailure?: () => void;
  }
}

export function getGoogleMapsApiKey(): string {
  try {
    const stored = localStorage.getItem(GM_KEY_STORAGE)?.trim();
    if (stored) return stored;
  } catch {
    // ignore storage errors
  }
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  if (envKey && envKey !== 'YOUR_GOOGLE_MAPS_API_KEY') {
    return envKey;
  }
  return '';
}

export function setGoogleMapsApiKey(key: string): void {
  const cleaned = key.trim();
  try {
    if (cleaned) {
      localStorage.setItem(GM_KEY_STORAGE, cleaned);
    } else {
      localStorage.removeItem(GM_KEY_STORAGE);
    }
  } catch {
    // ignore
  }
}

let loadedKey: string | null = null;
let loadPromise: Promise<void> | null = null;

export function loadGoogleMapsApi(apiKey: string): Promise<void> {
  if (!apiKey) {
    return Promise.reject(new Error('Google Maps APIキーが未設定です'));
  }
  if (window.google?.maps && loadedKey === apiKey) {
    return Promise.resolve();
  }
  if (loadPromise && loadedKey === apiKey) {
    return loadPromise;
  }

  loadedKey = apiKey;
  loadPromise = new Promise<void>((resolve, reject) => {
    // Remove previous script if switching keys
    const existing = document.getElementById('google-maps-js-sdk');
    if (existing) existing.remove();

    let settled = false;
    window.gm_authFailure = () => {
      if (!settled) {
        settled = true;
        loadedKey = null;
        loadPromise = null;
        reject(new Error('Google Maps APIキーの認証に失敗しました（課金設定・API有効化を確認してください）'));
      }
    };

    const script = document.createElement('script');
    script.id = 'google-maps-js-sdk';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&language=ja&region=JP&v=weekly`;

    script.onload = () => {
      if (window.google?.maps && !settled) {
        settled = true;
        resolve();
      } else if (!settled) {
        settled = true;
        loadedKey = null;
        loadPromise = null;
        reject(new Error('Google Maps APIの初期化に失敗しました'));
      }
    };

    script.onerror = () => {
      if (!settled) {
        settled = true;
        loadedKey = null;
        loadPromise = null;
        reject(new Error('Google Maps APIスクリプトの読み込みに失敗しました'));
      }
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}
