// حفظ تقدّم الطالب على جهازه (localStorage = ذاكرة صغيرة داخل المتصفح).
// ما فيه حساب ولا قاعدة بيانات: بياناته ما تطلع من جواله أبدًا.
// الشاشات ما تعرف وين ينحفظ: تكلم هذا الملف بس.
//
// شكل البيانات:
// {
//   markedPassed: ['نال 1200'],            // «لا، خلصتها»
//   chosenElectives: ['ذاع 1001'],         // المتطلبات اللي اختارها
//   load: 'medium' | null,                 // الحمل (null = الافتراضي)
//   removed: ['عال 2310'],                 // مواد شالها من خطته
//   current: ['نال 1220'],                 // مواد يدرسها هالترم
//   dropping: ['نال 1220'],                // منها: ناوي يحذفها
//   gpaInputs: { current, earned, planned, target } | null   // نصوص صفحة المعدل (null = خذ رقم ملفاته)
//   record: {...} | null                   // اللي قريناه من ملفاته، أو null لو ما رفع للحين
// }
//
// لو المتصفح ما سمح بالحفظ (وضع خاص مثلاً، أو الذاكرة مليانة) نكمل عادي: الموقع يشتغل، بس ما يتذكر.

const KEY = 'ershodani.progress.v1'
const PREFIX = 'ershodani.' // كل اللي يحفظه الموقع يبدأ بهذا (الشعب اللي اختارها، الحرم، الترحيب…)

export const EMPTY_PROGRESS = { markedPassed: [], chosenElectives: [], load: null, removed: [], current: [], dropping: [], gpaInputs: null, record: null }

const LOAD_KEYS = ['light', 'medium', 'heavy']
const MAX_LIST = 40
const MAX_CURRENT = 15
const FAILED = ['هـ', 'ح', 'هد', 'ع'] // تقديرات ما تعتبر نجاح

// قائمة رموز مواد: بدون تكرار ولا فاضي، وما تتعدى الحد.
export function codeList(list, max = MAX_LIST) {
  if (!Array.isArray(list)) return []
  return [...new Set(list.filter((c) => typeof c === 'string' && c.trim()))].slice(0, max)
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// نتأكد من شكل البيانات قبل ما نحفظها وبعد ما نقراها: لو أحد عبث فيها أو تغيّر شكلها، ما يخرب الموقع.
export function cleanProgress(data) {
  if (!isObject(data)) return { ...EMPTY_PROGRESS }
  const gpa = isObject(data.gpaInputs) ? data.gpaInputs : null
  const record = isObject(data.record) && Array.isArray(data.record.transcript) && isObject(data.record.currentLevel) ? data.record : null
  return {
    markedPassed: codeList(data.markedPassed),
    chosenElectives: codeList(data.chosenElectives),
    load: LOAD_KEYS.includes(data.load) ? data.load : null,
    removed: codeList(data.removed),
    current: codeList(data.current, MAX_CURRENT),
    dropping: codeList(data.dropping, MAX_CURRENT),
    gpaInputs: gpa && {
      current: typeof gpa.current === 'string' ? gpa.current : null,
      earned: typeof gpa.earned === 'string' ? gpa.earned : null,
      planned: typeof gpa.planned === 'string' ? gpa.planned : null,
      target: typeof gpa.target === 'string' ? gpa.target : null,
    },
    record,
  }
}

export function loadProgress() {
  try {
    const text = localStorage.getItem(KEY)
    return text ? cleanProgress(JSON.parse(text)) : { ...EMPTY_PROGRESS }
  } catch {
    return { ...EMPTY_PROGRESS }
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cleanProgress(progress)))
  } catch (error) {
    console.error('[Ershodani] Could not save progress on this device:', error.message)
  }
}

// «امسح بياناتي من هالجهاز»: نمسح كل شي حفظه الموقع.
export function eraseAll() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // ما يضر
  }
}

// الطالب رفع ملفات جديدة: نبدّل القديم كامل.
// «لا، خلصتها» تبقى بس للمواد اللي لسا ما تجاوزها، والمتطلبات المختارة تبقى بس لو لسا مفتوحة.
// مواد هالترم تنمسح: القديمة ممكن تكون من ترم فات.
export function progressAfterUpload({ report, transcript }, previous, readAt = new Date().toISOString()) {
  const passedNow = new Set(transcript.transcript.filter((t) => !FAILED.includes(t.grade)).map((t) => t.course))
  const openOptions = new Set([...report.groups.flatMap((g) => g.options), ...report.mandatoryUniversity])
  return {
    ...previous,
    markedPassed: previous.markedPassed.filter((c) => !passedNow.has(c)),
    chosenElectives: previous.chosenElectives.filter((c) => openOptions.has(c)),
    current: [],
    dropping: [],
    record: {
      transcript: transcript.transcript,
      currentLevel: report.currentLevel,
      remainingLevels: report.remainingLevels,
      mandatoryUniversity: report.mandatoryUniversity,
      groups: report.groups,
      summary: { cumulativeGpa: transcript.summary.cumulativeGpa, earnedHours: transcript.summary.earnedHours, gpaHours: transcript.summary.gpaHours ?? null },
      readAt,
    },
  }
}
