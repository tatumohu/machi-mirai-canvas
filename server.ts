import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface HistoryItem {
  sender: 'user' | 'ai';
  text: string;
}

interface GenerateRequestBody {
  prompt?: string;
  municipality?: string;
  history?: HistoryItem[];
  referenceImageUrl?: string | null;
  context?: 'post' | 'comment';
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function resolveImageToInlineData(
  imageUrl?: string | null
): Promise<{ mimeType: string; data: string } | null> {
  if (!imageUrl || typeof imageUrl !== 'string') return null;

  if (imageUrl.startsWith('data:')) {
    const match = imageUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/);
    if (!match) return null;
    return {
      mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
      data: match[2],
    };
  }

  if (imageUrl.startsWith('https://')) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(imageUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) return null;
      const mimeType = contentType.split(';')[0].trim();
      if (mimeType === 'image/svg+xml') return null;
      const arrayBuf = await res.arrayBuffer();
      const base64 = Buffer.from(arrayBuf).toString('base64');
      return { mimeType, data: base64 };
    } catch {
      return null;
    }
  }

  return null;
}

function sanitizeSvg(rawSvg: string): string | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const startIdx = rawSvg.indexOf('<svg');
  const endIdx = rawSvg.lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;

  let svg = rawSvg.slice(startIdx, endIdx + 6);
  // Remove potentially unsafe tags or event handlers
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
  svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  svg = svg.replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '');
  svg = svg.replace(/javascript:/gi, '');

  if (!svg.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg viewBox="0 0 800 500"');
  }
  return svg;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/studio/generate', async (req, res) => {
    const body = (req.body || {}) as GenerateRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const municipality =
      typeof body.municipality === 'string' && body.municipality.trim()
        ? body.municipality.trim()
        : '長野県 小布施町';
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const context = body.context === 'comment' ? 'comment' : 'post';

    if (!prompt) {
      res.status(400).json({ error: '要望を入力してください。' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini APIキーが設定されていません。AI Studioの「Settings > Secrets」パネルでGEMINI_API_KEYを確認してください。',
      });
      return;
    }

    try {
      const inlineImage = await resolveImageToInlineData(body.referenceImageUrl);

      const historyText =
        history.length > 0
          ? history
              .map((h) => `${h.sender === 'user' ? '利用者' : 'AI'}: ${h.text}`)
              .join('\n')
          : '（初回のリクエスト）';

      const systemInstruction = `あなたは日本の地域づくりアプリ「まちの未来キャンバス」の専属イラストレーター兼まちづくり相談パートナーです。
高齢者にも親しみやすく温かい口調の日本語で応答し、利用者の要望を反映した美しい日本のまちづくり未来イメージ図をSVGイラストとして描きます。

【SVG作成ルール】
1. 必ず <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500"> 形式で出力する。
2. 単なる枠や文字カードではなく、空のグラデーション、山並みや街並み、木造建築・瓦屋根・縁側・のれん・看板・木製ベンチ・花壇・街路樹・穏やかな太陽や照明・会話を楽しむ人々（お年寄りや子ども、若者）など、絵本や建築パースのように温かみのある豊かな風景イラストを <defs><linearGradient>, <path>, <rect>, <circle>, <polygon>, <ellipse>, <g> を使って丁寧に描く。
3. 過去の会話履歴がある場合は、前の構図や要素を活かしつつ、今回の修正指示（例：「カフェを寿司屋に」「もっと明るく」「ベンチを増やして」など）を明確に視覚反映させる。
4. 看板や暖簾などに短い日本語ラベルを入れてもよいが、画面を覆う説明文ボックスは置かない（風景イラストを主役にする）。
5. <script>や外部画像URLは絶対に使わない。`;

      const userInstruction = `対象地域: ${municipality}
用途: ${context === 'comment' ? '地域課題の投稿に対する未来提案コメント' : '新しい未来の姿の投稿'}
これまでの対話履歴:
${historyText}

今回の利用者の要望:
${prompt}

${inlineImage ? '添付された現在の場所の写真を参考にしつつ、この場所が素敵に生まれ変わった未来の姿を描いてください。' : '日本の地域の温かみのある風景として未来の姿を描いてください。'}

replyText（2〜3文の温かく分かりやすい日本語コメント。修正の提案も一言添える）と、svgCode（完全なSVG文字列）をJSONで返してください。`;

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (inlineImage) {
        parts.push({ inlineData: inlineImage });
      }
      parts.push({ text: userInstruction });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description:
                  '利用者への温かい日本語の返答コメント（2〜3文）。どこを工夫したか、さらに調整できることを優しく伝える。',
              },
              svgCode: {
                type: Type.STRING,
                description:
                  'viewBox="0 0 800 500" の温かみのある日本のまちづくり未来風景イラストの完全なSVGコード。',
              },
            },
            required: ['replyText', 'svgCode'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'AIからの応答が空でした。もう一度お試しください。',
        });
        return;
      }

      let parsed: { replyText?: string; svgCode?: string };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'AIの応答形式を読み取れませんでした。もう一度お試しください。',
        });
        return;
      }

      const cleanSvg = sanitizeSvg(parsed.svgCode ?? '');
      if (!cleanSvg) {
        res.status(502).json({
          error: '未来図の描画データを作成できませんでした。別の言い回しでもう一度お試しください。',
        });
        return;
      }

      const imageUrl = `data:image/svg+xml;base64,${Buffer.from(cleanSvg, 'utf-8').toString('base64')}`;
      const text =
        (parsed.replyText ?? '').trim() ||
        'ご希望に合わせて地域の未来イメージを描きました！さらに変えたい部分があればお知らせください。';

      res.json({ text, imageUrl });
    } catch (err: unknown) {
      console.error('Gemini generation error:', err);
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error:
            'Gemini APIキーの認証に失敗しました。AI Studioの「Settings > Secrets」パネルでAPIキーをご確認ください。',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error:
            '現在リクエストが混み合っています。少し時間をおいてからもう一度お試しください。',
        });
        return;
      }
      res.status(500).json({
        error: '未来図の作成中にエラーが発生しました。もう一度お試しください。',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
