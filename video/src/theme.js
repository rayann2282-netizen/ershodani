// هوية ارشدني في الفيديو: نفس ألوان web/src/tokens.css ونفس الخطوط.
import { loadFont as loadReadex } from '@remotion/google-fonts/ReadexPro'
import { loadFont as loadPlex } from '@remotion/google-fonts/IBMPlexSansArabic'

const readex = loadReadex('normal', { weights: ['500', '700'], subsets: ['arabic', 'latin'] })
const plex = loadPlex('normal', { weights: ['400', '600', '700'], subsets: ['arabic', 'latin'] })

export const FONT_DISPLAY = readex.fontFamily
export const FONT_BODY = plex.fontFamily

export const C = {
  bg: '#101315',
  surface: '#1a1f22',
  line: '#2a3135',
  text: '#eef1ef',
  text2: '#a3acb0',
  accent: '#2ec4b6',
  onAccent: '#062420',
  warning: '#f2b35b',
  logoTile: '#0a1833',
}

export const FPS = 30
export const W = 1080
export const H = 1920

// توقيت المشاهد بالإطارات (٣٠ إطار = ثانية)، مظبوط على public/voice.mp3 (٢١٫٢ ث):
// التوقفات في الصوت طلّعناها بـ ffmpeg silencedetect. لو تغيّر الصوت، نظبط هنا.
export const SCENES = {
  hook: { from: 0, duration: 131 }, //      ٠٫٠ ث: لعبت في خطتك وصرت ضايع؟ إيش بتنزّل الترم الجاي؟
  problem: { from: 131, duration: 53 }, //  ٤٫٤ ث: وإيش المواد المتعارضة؟
  reveal: { from: 184, duration: 55 }, //   ٦٫١ ث: ارشدني يجاوبك بدقيقة!
  demo: { from: 239, duration: 290 }, //    ٨٫٠ ث: ارفع ملفين… ويحسب المعدل اللي تحتاجه
  cta: { from: 529, duration: 183 }, //     ١٧٫٦ ث: ارشدني! لطلاب نظم المعلومات… (+٢٫٥ ث بعد الصوت)
}
export const TOTAL = 712
// داخل مشهد الجوال: متى تبدأ كل شاشة (إطار من بداية المشهد).
export const DEMO_STARTS = [0, 69, 115, 169, 232] // رفع ١٠٫٣ ← خطة ١١٫٨ ← تعارض ١٣٫٦ ← جدول ١٥٫٧ ← معدل

// أرقام عربية: 1220 ← ١٢٢٠
export const ar = (v) => String(v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
