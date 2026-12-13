import { AbsoluteFill, Audio, Easing, Img, Sequence, getStaticFiles, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { C, DEMO_STARTS, FONT_BODY, FONT_DISPLAY, SCENES, ar } from './theme.js'

// فيديو ارشدني التعريفي: ٥ مشاهد. كل مشهد في <Sequence>، فإطاره يبدأ من صفر داخل المشهد.
// الصوت: لو حطيت public/voice.mp3 ينضاف تلقائي.
export const Ershodani = () => {
  const hasVoice = getStaticFiles().some((f) => f.name === 'voice.mp3')
  return (
    <AbsoluteFill style={{ background: C.bg, direction: 'rtl', fontFamily: FONT_BODY, color: C.text }}>
      <Glow />
      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration}>
        <Hook />
      </Sequence>
      <Sequence from={SCENES.problem.from} durationInFrames={SCENES.problem.duration}>
        <Problem />
      </Sequence>
      <Sequence from={SCENES.reveal.from} durationInFrames={SCENES.reveal.duration}>
        <Reveal />
      </Sequence>
      <Sequence from={SCENES.demo.from} durationInFrames={SCENES.demo.duration}>
        <Demo />
      </Sequence>
      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration}>
        <Cta />
      </Sequence>
      {hasVoice && <Audio src={staticFile('voice.mp3')} />}
    </AbsoluteFill>
  )
}

// ---------- أدوات صغيرة ----------

// ظهور واختفاء ناعم داخل المشهد.
function useFade(duration, inFrames = 12, outFrames = 12) {
  const frame = useCurrentFrame()
  return interpolate(frame, [0, inFrames, duration - outFrames, duration], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
}

function usePop(delay = 0, config = { damping: 14, stiffness: 120 }) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: frame - delay, fps, config })
}

// توهج فيروزي خفيف ورا كل شي، يتحرك ببطء.
function Glow() {
  const frame = useCurrentFrame()
  const y = interpolate(frame, [0, 900], [600, 1300])
  return (
    <AbsoluteFill
      style={{ background: `radial-gradient(circle at 50% ${y}px, ${C.accent}22 0%, transparent 45%)` }}
    />
  )
}

function LogoTile({ size = 160 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.28, overflow: 'hidden', background: C.logoTile, boxShadow: `0 20px 60px ${C.accent}33` }}>
      <Img src={staticFile('logo.jpg')} style={{ width: size * 1.6, height: size * 1.6, margin: -size * 0.3 }} />
    </div>
  )
}

// ---------- ١. السؤال ----------
const CHIP_SPOTS = [
  [250, 140], [820, 200], [520, 330], [200, 470], [800, 520], [480, 660],
  [260, 1420], [780, 1470], [500, 1580], [220, 1690], [800, 1730], [520, 1840],
]
const CODES = ['نال 1220', 'عال 1322', 'حسب 1250', 'نال 1241', 'احص 1011', 'نال 1350', 'ذاع 1001', 'نال 1310', 'عال 1241', 'نال 1290', 'ريض 1112', 'نال 1480']

function Hook() {
  const frame = useCurrentFrame()
  const fade = useFade(SCENES.hook.duration, 8, 14)
  const title = usePop(6)
  const question = usePop(84) // مع «إيش بتنزّل الترم الجاي؟» (٢٫٨ ث)
  return (
    <AbsoluteFill style={{ opacity: fade, alignItems: 'center', justifyContent: 'center' }}>
      {CODES.map((code, i) => {
        // أماكن ثابتة فوق العنوان وتحته، عشان ما يتغطى العنوان ولا تركب الرموز على بعض.
        const [x, y0] = CHIP_SPOTS[i]
        const drift = interpolate(frame, [0, 120], [0, -80 - random(`d${i}`) * 120])
        const appear = interpolate(frame, [i * 3, i * 3 + 15], [0, 0.55], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
        return (
          <div
            key={code}
            style={{
              position: 'absolute', left: x, top: y0 + drift, transform: `translateX(-50%) rotate(${(random(`r${i}`) - 0.5) * 30}deg)`,
              fontFamily: FONT_DISPLAY, fontSize: 44, color: C.text2, opacity: appear, padding: '10px 22px', border: `2px solid ${C.line}`, borderRadius: 999, whiteSpace: 'nowrap',
            }}
          >
            {ar(code)}
          </div>
        )
      })}
      {/* السؤال الأول للطالب الضايع، وبعده سؤاله الحقيقي. */}
      <div style={{ textAlign: 'center', transform: `scale(${0.6 + title * 0.4})`, opacity: title }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 124, lineHeight: 1.2 }}>
          لعبت في خطتك
          <br />
          وصرت <span style={{ color: C.warning }}>ضايع؟</span>
        </div>
        <div style={{ marginTop: 40, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 84, color: C.accent, opacity: question, transform: `translateY(${(1 - question) * 30}px)` }}>
          إيش بتنزّل الترم الجاي؟
        </div>
      </div>
    </AbsoluteFill>
  )
}

// ---------- ٢. المشكلة ----------
const PILES = [
  { t: 'الخطة الدراسية', icon: '📚' },
  { t: 'المتطلبات السابقة', icon: '🔒' },
  { t: 'المعدل اللي تحتاجه', icon: '🎯' },
  { t: 'الشعب والتعارض', icon: '🗓️' },
]

function Problem() {
  const frame = useCurrentFrame()
  const fade = useFade(SCENES.problem.duration, 6, 8)
  const caption = usePop(8)
  const shake = frame > 28 ? Math.sin(frame * 1.7) * interpolate(frame, [28, 50], [10, 0], { extrapolateRight: 'clamp' }) : 0
  return (
    <AbsoluteFill style={{ opacity: fade, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: 880, height: 1000, marginTop: -160, transform: `translateX(${shake}px)` }}>
        {PILES.map((p, i) => {
          const drop = popAt(frame, i * 5)
          const rot = [-6, 5, -4, 6][i]
          return (
            <div
              key={p.t}
              style={{
                position: 'absolute', left: 50 + (i % 2) * 60, top: 80 + i * 215 - (1 - drop) * 500, width: 720, opacity: drop, whiteSpace: 'nowrap',
                transform: `rotate(${rot * drop}deg)`, background: C.surface, border: `2px solid ${C.line}`, borderRadius: 40, padding: '44px 50px',
                display: 'flex', alignItems: 'center', gap: 30, fontSize: 58, fontWeight: 700, boxShadow: '0 30px 60px #0008',
              }}
            >
              <span>{p.icon}</span>
              <span>{p.t}</span>
            </div>
          )
        })}
      </div>
      <div style={{ position: 'absolute', bottom: 260, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 78, whiteSpace: 'nowrap', color: C.warning, opacity: caption, transform: `translateY(${(1 - caption) * 40}px)` }}>
        وإيش المواد المتعارضة؟
      </div>
    </AbsoluteFill>
  )
}

// spring بدون hook (نستخدمها داخل map).
function popAt(frame, delay) {
  return spring({ frame: frame - delay, fps: 30, config: { damping: 12, stiffness: 110 } })
}

// ---------- ٣. ارشدني ----------
function Reveal() {
  const fade = useFade(SCENES.reveal.duration, 5, 8)
  const logo = usePop(0, { damping: 10, stiffness: 140 })
  const word = usePop(8)
  const line = usePop(18)
  return (
    <AbsoluteFill style={{ opacity: fade, alignItems: 'center', justifyContent: 'center', gap: 50 }}>
      <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -20}deg)` }}>
        <LogoTile size={260} />
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 170, opacity: word, transform: `translateY(${(1 - word) * 50}px)` }}>ارشدني</div>
      <div style={{ fontSize: 60, color: C.text2, opacity: line }}>يرتّب لك ترمك الجاي</div>
    </AbsoluteFill>
  )
}

// ---------- ٤. الموقع يشتغل ----------
// خمس لقطات داخل جوال. كل وحدة ~٧٢ إطار (٢٫٤ ث).
const STEPS = [
  { label: 'ارفع ملفين من الخدمات الذاتية', view: 'upload' },
  { label: 'خطتك مرتّبة: المتأخرة أول', view: 'plan.png' },
  { label: 'المواد المتعارضة', view: 'conflict' },
  { label: 'جدول بدون تعارض', view: 'schedule' },
  { label: 'المعدل اللي تحتاجه', view: 'gpa.png' },
]
const startOf = (i) => (i < DEMO_STARTS.length ? DEMO_STARTS[i] : SCENES.demo.duration)

function Demo() {
  const frame = useCurrentFrame()
  const fade = useFade(SCENES.demo.duration, 10, 10)
  const phoneIn = usePop(0, { damping: 16, stiffness: 90 })
  const index = DEMO_STARTS.filter((start) => frame >= start).length - 1
  const local = frame - DEMO_STARTS[index]
  const labelPop = spring({ frame: local, fps: 30, config: { damping: 14 } })
  return (
    <AbsoluteFill style={{ opacity: fade, alignItems: 'center' }}>
      {/* اسم الميزة فوق الجوال */}
      <div style={{ marginTop: 120, height: 130, display: 'flex', alignItems: 'center', gap: 24, fontSize: 64, fontWeight: 700, opacity: labelPop, transform: `translateY(${(1 - labelPop) * 30}px)` }}>
        <span style={{ width: 76, height: 76, borderRadius: 38, background: C.accent, color: C.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50 }}>✓</span>
        {STEPS[index].label}
      </div>
      {/* نقاط الخطوات */}
      <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
        {STEPS.map((s, i) => (
          <div key={s.label} style={{ width: i === index ? 60 : 18, height: 18, borderRadius: 9, background: i <= index ? C.accent : C.line }} />
        ))}
      </div>
      {/* الجوال */}
      <div
        style={{
          marginTop: 60, width: 720, height: 1460, borderRadius: 90, border: `14px solid #2b3236`, background: C.bg, overflow: 'hidden', position: 'relative',
          transform: `translateY(${(1 - phoneIn) * 900}px)`, boxShadow: `0 40px 120px #000c, 0 0 0 2px ${C.line}`,
        }}
      >
        {STEPS.map((s, i) => {
          const enter = interpolate(frame, [startOf(i) - 6, startOf(i) + 8], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
          const leave = interpolate(frame, [startOf(i + 1) - 6, startOf(i + 1) + 8], [0, -1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
          const x = i === 0 ? leave : i === STEPS.length - 1 ? enter : enter + leave
          if (Math.abs(x) >= 1) return null
          return (
            <div key={s.label} style={{ position: 'absolute', inset: 0, transform: `translateX(${-x * 100}%)` }}>
              <Screen view={s.view} local={frame - startOf(i)} length={startOf(i + 1) - startOf(i)} />
            </div>
          )
        })}
      </div>
    </AbsoluteFill>
  )
}

function Screen({ view, local, length }) {
  if (view === 'upload') return <UploadScreen local={local} />
  if (view === 'schedule') return <ScheduleScreen local={local} />
  if (view === 'conflict') return <ConflictScreen local={local} />
  // لقطة حقيقية من الموقع (بيانات تجريبية)، مع نزول بطيء.
  const scroll = interpolate(local, [10, length], [0, -120], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) })
  return <Img src={staticFile(view)} style={{ width: '100%', transform: `translateY(${scroll}px)` }} />
}

// شاشة الرفع: ملفين يطيرون للجوال، بعدين «قرينا الملفين».
function UploadScreen({ local }) {
  const files = ['كشف المقررات المتبقية', 'السجل الأكاديمي']
  const done = interpolate(local, [44, 60], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <div style={{ padding: '120px 50px', display: 'flex', flexDirection: 'column', gap: 36 }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 64 }}>ارفع ملفاتك</div>
      {files.map((f, i) => {
        const p = spring({ frame: local - 4 - i * 10, fps: 30, config: { damping: 13 } })
        return (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 26, background: C.surface, borderRadius: 32, padding: '34px 36px', fontSize: 42, fontWeight: 600, transform: `translateY(${(1 - p) * -500}px)`, opacity: p }}>
            <span style={{ background: '#c0392b', color: '#fff', borderRadius: 12, padding: '6px 14px', fontSize: 28, fontWeight: 700 }}>PDF</span>
            {f}
            <span style={{ marginInlineStart: 'auto', color: C.accent, opacity: done }}>✓</span>
          </div>
        )
      })}
      <div style={{ height: 14, borderRadius: 7, background: C.line, marginTop: 30, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${interpolate(local, [20, 58], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}%`, background: C.accent }} />
      </div>
      <div style={{ fontSize: 40, color: C.accent, fontWeight: 700, opacity: done }}>قرينا الملفين ✓ ملفاتك ما تطلع من جوالك</div>
    </div>
  )
}

// المواد المتعارضة: مادتين بنفس الوقت يصطدمون، وبعدها رسالة الموقع اللي تقول وش تشيل.
function ConflictScreen({ local }) {
  const fps = 30
  const slide = (delay, from) => {
    const p = spring({ frame: local - delay, fps, config: { damping: 13 } })
    return { p, x: (1 - p) * from }
  }
  const a = slide(4, 420)
  const b = slide(12, -420)
  const clash = interpolate(local, [24, 30, 36], [0, 1, 0.6], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const alert = spring({ frame: local - 34, fps, config: { damping: 14 } })
  const card = (name, code, x, opacity) => (
    <div style={{ width: 280, padding: '26px 20px', borderRadius: 24, background: C.accent, color: C.onAccent, textAlign: 'center', transform: `translateX(${x}px)`, opacity, boxShadow: `0 0 0 ${clash * 6}px ${C.warning}` }}>
      <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.3 }}>{name}</div>
      <div style={{ fontSize: 26, marginTop: 8 }}>{ar(code)}</div>
    </div>
  )
  return (
    <div style={{ height: '100%', padding: '0 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 56 }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 58 }}>الاثنين ١:٢٥ م</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, position: 'relative' }}>
        {card('مبادئ إدارة المشاريع', 'نال 1241', a.x, a.p)}
        {card('أنظمة التشغيل', 'عال 1322', b.x, b.p)}
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: `translate(-50%, -50%) scale(${clash * 1.3})`, width: 90, height: 90, borderRadius: 45, background: C.warning, color: C.bg, fontSize: 56, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>!</div>
      </div>
      <div style={{ border: `4px solid ${C.warning}`, borderRadius: 32, padding: '30px 34px', opacity: alert, transform: `translateY(${(1 - alert) * 40}px)` }}>
        <div style={{ fontSize: 40, fontWeight: 700, color: C.warning, marginBottom: 14 }}>كل شعبهم بنفس الوقت</div>
        <div style={{ fontSize: 34, color: C.text, lineHeight: 1.5 }}>لازم تشيل وحدة منهم من خطتك، وارشدني يعطيك البديل.</div>
      </div>
    </div>
  )
}

// جدول الأسبوع: المحاضرات تطلع وحدة ورا الثانية.
const BLOCKS = [
  { d: 0, s: 8, e: 9.75, c: 'نال 1220' }, { d: 2, s: 8, e: 9.75, c: 'نال 1220' },
  { d: 1, s: 10, e: 11.75, c: 'حسب 1250' }, { d: 3, s: 10, e: 11.75, c: 'حسب 1250' },
  { d: 0, s: 11, e: 12.75, c: 'عال 1322' }, { d: 2, s: 11, e: 12.75, c: 'عال 1322' },
  { d: 1, s: 13, e: 14.5, c: 'نال 1241' }, { d: 3, s: 13, e: 14.5, c: 'نال 1241' },
]
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']

function ScheduleScreen({ local }) {
  const top = 260
  const hour = 120
  return (
    <div style={{ padding: '110px 30px 0' }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 60, marginBottom: 10 }}>{ar(18)} جدول بدون تعارض</div>
      <div style={{ fontSize: 34, color: C.text2 }}>٤ أيام دوام · الخميس أوف</div>
      <div style={{ position: 'absolute', top, insetInline: 30, display: 'flex', gap: 8 }}>
        {DAYS.map((name, d) => (
          <div key={name} style={{ flex: 1 }}>
            <div style={{ textAlign: 'center', fontSize: 28, fontWeight: 700, color: C.text2, height: 60 }}>{name}</div>
            <div style={{ position: 'relative', height: hour * 7, background: C.surface, borderRadius: 16 }}>
              {BLOCKS.filter((b) => b.d === d).map((b, i) => {
                const order = BLOCKS.indexOf(b)
                const p = spring({ frame: local - 6 - order * 5, fps: 30, config: { damping: 12 } })
                return (
                  <div
                    key={i}
                    style={{
                      position: 'absolute', insetInline: 4, top: (b.s - 8) * hour, height: (b.e - b.s) * hour, background: C.accent, color: C.onAccent, borderRadius: 14,
                      fontSize: 26, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', transform: `scale(${p})`, opacity: p,
                    }}
                  >
                    {ar(b.c)}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- ٥. الختام ----------
function Cta() {
  const logo = usePop(0)
  const url = usePop(14)
  const who = usePop(26)
  const fadeOut = interpolate(useCurrentFrame(), [SCENES.cta.duration - 15, SCENES.cta.duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 56, opacity: fadeOut }}>
      <div style={{ transform: `scale(${logo})` }}>
        <LogoTile size={220} />
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 140, opacity: logo }}>ارشدني</div>
      <div
        style={{
          direction: 'ltr', fontFamily: FONT_DISPLAY, fontWeight: 500, fontSize: 60, background: C.accent, color: C.onAccent, padding: '28px 56px', borderRadius: 999,
          transform: `scale(${url})`, opacity: url,
        }}
      >
        ershodani.vercel.app
      </div>
      <div style={{ textAlign: 'center', fontSize: 50, color: C.text2, lineHeight: 1.6, opacity: who, transform: `translateY(${(1 - who) * 30}px)` }}>
        لطلاب نظم المعلومات
        <br />
        جامعة الإمام
      </div>
    </AbsoluteFill>
  )
}
