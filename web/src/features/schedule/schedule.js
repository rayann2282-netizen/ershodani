import { ar } from '../../lib/format.js'

// «رتّب جدولك»: نرتب شعب مواد الترم الجاي في جداول بدون تعارض.
// دوال "pure": تاخذ بيانات وترجع نتيجة، بدون شاشة ولا إنترنت، فنختبرها لحالها (schedule.test.js).
//
// الشعبة (من sections-<term>.json):
//   { c: 'نال 1220', crn: '25796', s: '171', g: 'm'|'f', seats, max, t: 'المحاضر',
//     m: [[[0, 2], '0825', '0915', 0]],                 ← المحاضرات: [[الأيام], البداية, النهاية, عن بعد؟ (1/0)]
//     x: { date: '2027-01-03', b: '1000', e: '1200' } } ← الاختبار النهائي (أو null)
//   الأيام: ٠ الأحد … ٤ الخميس. «عن بعد» = القاعة مكتوب فيها «عن بعد» في الخدمات الذاتية.

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']
const MAX_FOUND = 5000 // نحتفظ بأحسن هالعدد من الجداول بس، عشان ذاكرة الجوال
const MAX_STEPS = 200000 // ونوقف لو جربنا تركيبات كثيرة مرة، عشان الجوال ما يعلق

// «0825» ← دقايق من بداية اليوم (٥٠٥).
export const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2, 4))

// مواعيد الشعبة مفرودة: موعد لكل يوم. نحفظها أول مرة نحسبها (cache)، لأن البحث يسألها آلاف المرات.
const meetingsCache = new WeakMap()
export function meetingsOf(section) {
  const cached = meetingsCache.get(section)
  if (cached) return cached
  const out = []
  for (const [days, begin, end, online] of section.m ?? []) {
    for (const day of days) out.push({ day, start: toMinutes(begin), end: toMinutes(end), online: online === 1 })
  }
  meetingsCache.set(section, out)
  return out
}

// تعارض = نفس اليوم والأوقات متداخلة. (حتى عن بعد: ما تقدر تحضر محاضرتين بنفس الوقت.)
export function sectionsConflict(a, b) {
  const mb = meetingsOf(b)
  return meetingsOf(a).some((x) => mb.some((y) => x.day === y.day && x.start < y.end && y.start < x.end))
}

// اختبار الشعبتين النهائي بنفس اليوم والأوقات متداخلة؟ (شعبة بلا موعد اختبار ما تتعارض.)
export function examsConflict(a, b) {
  const x = a.x
  const y = b.x
  return Boolean(x?.date && y?.date && x.date === y.date && toMinutes(x.b) < toMinutes(y.e) && toMinutes(y.b) < toMinutes(x.e))
}

// ما تنفع مع بعض: محاضراتهم بنفس الوقت، أو اختبارهم النهائي بنفس الوقت.
export function conflicts(a, b) {
  return sectionsConflict(a, b) || examsConflict(a, b)
}

// تعارض الاختبارات النهائية: نفس اليوم والأوقات متداخلة. يرجّع أزواج المواد المتعارضة.
export function examClashes(sections) {
  const withExam = sections.filter((s) => s.x?.date)
  const clashes = []
  for (let i = 0; i < withExam.length; i++) {
    for (let j = i + 1; j < withExam.length; j++) {
      const a = withExam[i].x
      const b = withExam[j].x
      if (a.date === b.date && toMinutes(a.b) < toMinutes(b.e) && toMinutes(b.b) < toMinutes(a.e)) clashes.push([withExam[i].c, withExam[j].c])
    }
  }
  return clashes
}

// هل الشعبة تمشي مع فلاتر الطالب؟ الفلاتر تخص المحاضرات الحضورية بس.
export function passesFilters(section, { daysOff = [], earliest = null, latest = null, openOnly = false } = {}) {
  if (openOnly && !(section.seats > 0)) return false
  return meetingsOf(section)
    .filter((m) => !m.online)
    .every((m) => !daysOff.includes(m.day) && (earliest === null || m.start >= earliest) && (latest === null || m.end <= latest))
}

// كيف يحس الطالب بالجدول: كم يوم يداوم حضوري، وكم دقيقة فراغ بين المحاضرات، ومتى يبدأ.
export function scoreSchedule(sections) {
  const byDay = {}
  for (const m of sections.flatMap(meetingsOf)) if (!m.online) (byDay[m.day] ??= []).push(m)
  let gaps = 0
  let earliest = Infinity
  for (const list of Object.values(byDay)) {
    list.sort((a, b) => a.start - b.start)
    earliest = Math.min(earliest, list[0].start)
    for (let i = 1; i < list.length; i++) gaps += Math.max(0, list[i].start - list[i - 1].end)
  }
  return { days: Object.keys(byDay).map(Number).sort(), gaps, earliest: earliest === Infinity ? null : earliest }
}

// الأحسن أول: الأقل أيام، بعدها الأقل فراغ، بعدها اللي يبدأ متأخر.
const byComfort = (a, b) => a.days.length - b.days.length || a.gaps - b.gaps || (b.earliest ?? 0) - (a.earliest ?? 0)

// الجداول كلها: لكل مادة شعبة وحدة، وما فيه تعارض (لا في المحاضرات ولا في الاختبارات النهائية).
// يرجّع: الجداول مرتبة (الأقل أيام، بعدها الأقل فراغ، بعدها الأبدأ متأخر)،
// والمواد اللي ما لها شعب في مقره (missing)، واللي شعبها كلها ما تمشي مع الفلاتر (blocked).
export function buildSchedules({ courses, sections, campus, filters = {}, limit = 200, _inner = false }) {
  const missing = []
  const blocked = []
  const options = []
  for (const course of courses) {
    const all = sections.filter((s) => s.c === course && s.g === campus && !s.closed) // المقفلة ما تنسجل
    if (all.length === 0) {
      missing.push(course)
      continue
    }
    // شعبة بلا وقت (لسا ما تحدد) ما تتعارض مع شي، فتفوز بالغلط. نستخدمها بس لو ما فيه غيرها.
    const timed = all.filter((s) => s.m?.length > 0)
    const fit = (timed.length > 0 ? timed : all).filter((s) => passesFilters(s, filters))
    if (fit.length === 0) blocked.push(course)
    else options.push({ course, sections: fit })
  }

  // نبدأ بالمادة اللي شعبها أقل: يقل البحث كثير (اسمه backtracking: نرجع خطوة أول ما نلقى تعارض).
  options.sort((a, b) => a.sections.length - b.sections.length)
  // ندوّر على كل التركيبات (لين حد MAX_STEPS)، ونحتفظ بأحسن MAX_FOUND منها.
  // قبل كنا نوقف عند أول ٥٠٠٠، فأحياناً الجدول الأحسن ما يكون بينها.
  // واختصار (اسمه pruning): لو امتلت القائمة، أي جدول أيامه أكثر من أسوأ جدول فيها ما نكمّل فيه،
  // لأن الأيام بس تزيد كل ما أضفنا مادة.
  let found = []
  let total = 0
  let steps = 0
  let maxDays = Infinity // أكثر عدد أيام نقبله (يتحدد أول ما تمتلي القائمة)
  const picked = []
  const dayUse = [0, 0, 0, 0, 0] // كم محاضرة حضورية في كل يوم من اللي اخترناه
  const daysNow = () => dayUse.filter((n) => n > 0).length
  const keepBest = () => {
    found = found.sort(byComfort).slice(0, MAX_FOUND)
    if (found.length === MAX_FOUND) maxDays = found[MAX_FOUND - 1].days.length
  }
  const inPerson = (s) => meetingsOf(s).filter((m) => !m.online && m.day >= 0 && m.day < 5)
  function search(i) {
    if (steps >= MAX_STEPS || (_inner && total > 0)) return // «لو شلت مادة» يكفيه جدول واحد
    if (i === options.length) {
      total++
      found.push({ sections: [...picked], ...scoreSchedule(picked) })
      if (found.length >= MAX_FOUND * 2) keepBest()
      return
    }
    for (const s of options[i].sections) {
      steps++
      if (picked.some((p) => conflicts(p, s))) continue
      const ms = inPerson(s)
      for (const m of ms) dayUse[m.day]++
      if (daysNow() <= maxDays) {
        picked.push(s)
        search(i + 1)
        picked.pop()
      }
      for (const m of ms) dayUse[m.day]--
    }
  }
  if (options.length > 0 && blocked.length === 0) search(0)
  keepBest()

  const schedules = found.slice(0, limit)

  // لو ما لقينا ولا جدول: وش المادتين اللي كل شعبهم تتعارض؟ عشان نقول للطالب وش يشيل.
  // alwaysClash: محاضراتهم. examClash: اختبارهم النهائي (أغلب المواد لها موعد اختبار واحد لكل الشعب).
  const alwaysClash = []
  const examClash = []
  if (total === 0) {
    for (let i = 0; i < options.length; i++) {
      for (let j = i + 1; j < options.length; j++) {
        const [as, bs] = [options[i].sections, options[j].sections]
        if (!as.every((a) => bs.every((b) => conflicts(a, b)))) continue
        const pair = [options[i].course, options[j].course]
        if (as.every((a) => bs.every((b) => sectionsConflict(a, b)))) alwaysClash.push(pair)
        else examClash.push(pair)
      }
    }
  }

  // ولو ما فيه مادتين بعينهم (التعارض بين ٣ أو أكثر): أي مادة لو شالها يطلع له جداول؟
  const dropToFit = []
  if (total === 0 && alwaysClash.length === 0 && examClash.length === 0 && blocked.length === 0 && courses.length > 1 && !_inner) {
    for (const course of courses) {
      const rest = buildSchedules({ courses: courses.filter((c) => c !== course), sections, campus, filters, limit: 1, _inner: true })
      if (rest.total > 0) dropToFit.push(course)
    }
  }

  return { schedules, total, capped: steps >= MAX_STEPS, missing, blocked, alwaysClash, examClash, dropToFit }
}

// «1325» ← «١:٢٥ م»
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const h12 = ((h + 11) % 12) + 1
  return `${ar(h12)}:${m < 10 ? ar(0) : ''}${ar(m)} ${h < 12 ? 'ص' : 'م'}`
}

// ---------- الطالب يختار بنفسه ----------

// هل الشعبة تتعارض مع وحدة من اللي اختارها؟ يرجّع المادة اللي تتعارض معها (أو null).
export function clashWith(section, picked) {
  return picked.find((p) => p.c !== section.c && sectionsConflict(p, section))?.c ?? null
}

// نفس الفكرة للاختبار النهائي: المادة اللي اختبارها بنفس وقت اختبار هالشعبة (أو null).
export function examClashWith(section, picked) {
  return picked.find((p) => p.c !== section.c && examsConflict(p, section))?.c ?? null
}

// «كمّل لي الباقي»: الشعب اللي اختارها تبقى ثابتة، ونرتب باقي المواد حولها.
// يرجّع كل الجداول الممكنة (options) مرتبة من الأحسن، والطالب يقلّب بينها. picks = الأحسن.
// نرتبها بالجدول كامل (مع اختياراته)، مو بس بالمواد اللي رتبناها.
export function fillSchedule({ picked, courses, sections, campus, filters = {} }) {
  const rest = courses.filter((c) => !picked.some((p) => p.c === c))
  const free = sections.filter((s) => !picked.some((p) => p.c !== s.c && conflicts(p, s)))
  const result = buildSchedules({ courses: rest, sections: free, campus, filters, limit: Infinity })
  const options = result.schedules.map((s) => [...picked, ...s.sections]).map((list) => ({ sections: list, ...scoreSchedule(list) })).sort(byComfort)
  return { picks: options[0]?.sections ?? null, options, capped: result.capped, missing: result.missing, blocked: result.blocked }
}

// ---------- بريك الصلاة ----------
// أوقات ثابتة طول الترم في الجامعة: الظهر ١٢:٠٠–١:٠٠، والعصر ٣:١٠–٣:٤٥.
export const PRAYER_BREAKS = [
  { label: 'بريك الظهر', start: 12 * 60, end: 13 * 60 },
  { label: 'بريك العصر', start: 15 * 60 + 10, end: 15 * 60 + 45 },
]

// ---------- «رتّب جدولك بدون ملفات»: البحث عن مادة ----------
// نوحّد الكتابة عشان «اساسيات» تلقى «أساسيات»، و«نال١٢٢٠» تلقى «نال 1220».
export function normalizeSearch(text) {
  return String(text)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ـً-ْ]/g, '') // التطويل والتشكيل
    .replace(/\s+/g, ' ')
    .trim()
}

// المواد اللي لها شعب في مقره ويطابق اسمها أو رمزها اللي كتبه. nameOf يرجع اسم المادة (أو null لو ما نعرفها).
// يرجع [{ key, name }] مرتبة: اللي يبدأ بالكلمة أول، وبعدها بالرمز.
export function searchCourses({ query, sections, campus, nameOf, exclude = [], limit = 8 }) {
  const q = normalizeSearch(query)
  if (!q) return []
  const qTight = q.replace(/ /g, '')
  const keys = [...new Set(sections.filter((s) => s.g === campus).map((s) => s.c))]
  const found = []
  for (const key of keys) {
    const name = nameOf(key)
    if (!name || exclude.includes(key)) continue
    const n = normalizeSearch(name)
    const k = normalizeSearch(key)
    const byName = n.includes(q)
    const byCode = k.replace(/ /g, '').includes(qTight)
    if (byName || byCode) found.push({ key, name, rank: n.startsWith(q) || k.startsWith(q) ? 0 : 1 })
  }
  return found
    .sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key, 'ar'))
    .slice(0, limit)
    .map(({ key, name }) => ({ key, name }))
}

// ---------- نص «انسخ الأرقام المرجعية» ----------
// لكل شعبة: اسم المادة، رقم المقرر، الرقم المرجعي، الشعبة، والدكتور (لو معروف). وبين كل مادة سطر فاضي.
export function sectionsText(sections, nameOf) {
  return sections
    .map((s) =>
      [
        nameOf(s.c),
        `رقم المقرر ${s.c.split(' ')[1]}`,
        `الرقم المرجعي ${s.crn}`,
        `شعبة ${s.s}`,
        s.t && `${s.g === 'f' ? 'الدكتورة' : 'الدكتور'} ${s.t}`,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n')
}
