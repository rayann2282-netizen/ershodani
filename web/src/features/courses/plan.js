// بناء خطة الترم الجاي. دوال "pure": تاخذ بيانات وترجع نتيجة، بدون شاشة ولا إنترنت،
// عشان نقدر نختبرها لحالها (plan.test.js).

import { COURSES, EQUIVALENTS, MAX_HOURS, MIN_HOURS, courseHours } from '../../data/studyPlan.js'

// رموز التقديرات الرسمية (رموز التقديرات للمقررات).
const PASSED = ['أ+', 'أ', 'ب+', 'ب', 'ج+', 'ج', 'د+', 'د', 'ند']
const FAILED = ['هـ', 'ح', 'هد']
const WITHDRAWN = ['ع']
const IN_PROGRESS = ['م', 'ل']

export function gradeStatus(grade) {
  if (PASSED.includes(grade)) return 'passed'
  if (FAILED.includes(grade)) return 'failed'
  if (WITHDRAWN.includes(grade)) return 'withdrawn'
  if (IN_PROGRESS.includes(grade)) return 'in-progress'
  return 'unknown'
}

// آخر تقدير لكل مادة (لو أعاد المادة، الأخير هو اللي يحسب).
// المادة القديمة تنحسب باسم مكافئها في الخطة الحالية (مثل «عال 1141» = «عال 1241»).
function latestStatusByCourse(transcript) {
  const map = {}
  for (const entry of transcript) map[EQUIVALENTS[entry.course] ?? entry.course] = gradeStatus(entry.grade)
  return map
}

// المتطلبات السابقة اللي ناقصة عليه لمادة (المادة اللي يدرسها الحين تعتبر مكتملة:
// القسم يسمح يسجل المادة لو متطلبها مسجل عنده هالترم).
export function unmetPrereqs(key, student, courses = COURSES) {
  const status = latestStatusByCourse(student.transcript)
  return (courses[key]?.prereqs ?? []).filter((p) => status[p] !== 'passed' && status[p] !== 'in-progress')
}

// هل المادة تقفل مادة إجبارية؟ نستخدمها عشان نقترح وش يتأجل.
function blocksMandatory(key, courses) {
  return Object.values(courses).some((c) => c.type === 'mandatory' && c.prereqs.includes(key))
}

export function buildPlan({ student, chosenElectives = [], deferred = [], courses = COURSES, maxHours = MAX_HOURS }) {
  const status = latestStatusByCourse(student.transcript)
  const isSatisfied = (key) => status[key] === 'passed' || status[key] === 'in-progress'
  // مواد يدرسها هالترم: بيخلصها، فما تدخل خطة الترم الجاي. (اللي تعتمد عليها تطلع «تنفتح لك إذا تجاوزت…».)
  const done = (key) => status[key] === 'passed' || status[key] === 'in-progress'
  const inProgress = Object.keys(status).filter((key) => status[key] === 'in-progress')

  // ١. المتأخرة: مادة تخصص إجبارية ما تجاوزها أو انسحب منها.
  //    المواد العامة واختياري التخصص مو متأخرة: يقدر ياخذ بدالها مادة ثانية من نفس القسم،
  //    فتبقى له في «أضف مادة» لو يبي يرجع لها.
  const late = []
  for (const [key, s] of Object.entries(status)) {
    if (isLate(key, s, courses)) late.push({ key, reason: s, hours: courseHours(key), locks: [] })
  }
  const lateKeys = late.map((c) => c.key)

  // ٢. مواد مستواك: متاحة، أو مقفلة بسبب متطلب ناقص.
  const eligible = []
  const locked = []
  const prereqsOf = (key) => courses[key]?.prereqs ?? []
  const conditionalOn = (key) => prereqsOf(key).filter((p) => status[p] === 'in-progress')
  for (const key of student.currentLevel.courses) {
    if (lateKeys.includes(key) || done(key)) continue
    const blockedBy = prereqsOf(key).filter((p) => !isSatisfied(p))
    if (blockedBy.length > 0) locked.push({ key, blockedBy })
    else eligible.push({ key, hours: courseHours(key), conditionalOn: conditionalOn(key), level: student.currentLevel.level })
  }

  // ٣. لو باقي مكان: نعبّي من المستويات اللي بعده، بترتيب الخطة، لين نوصل الحد.
  //    مادة متطلبها نفسه في خطة هالترم ما ينفع تاخذها معه، فتطلع «مقفلة» بس للمستوى اللي بعده مباشرة.
  const thisTerm = new Set([...lateKeys, ...eligible.map((c) => c.key)])
  let used = [...late, ...eligible].reduce((sum, c) => sum + c.hours, 0)
  const laterLevels = (student.remainingLevels ?? []).filter((l) => l.level > (student.currentLevel.level ?? 0))
  laterLevels.forEach((lvl, index) => {
    for (const key of lvl.courses) {
      if (thisTerm.has(key) || done(key)) continue
      const blockedBy = prereqsOf(key).filter((p) => !isSatisfied(p))
      if (blockedBy.length > 0) {
        // نعرض المقفلة بس من المستوى اللي بعده مباشرة، عشان القائمة ما تطول.
        if (index === 0 && blockedBy.every((p) => thisTerm.has(p))) locked.push({ key, blockedBy })
        continue
      }
      const hours = courseHours(key)
      if (used + hours > maxHours) continue
      eligible.push({ key, hours, conditionalOn: conditionalOn(key), level: lvl.level })
      thisTerm.add(key)
      used += hours
    }
  })

  // كل مادة متأخرة: وش المواد اللي قفلتها؟
  for (const item of late) item.locks = locked.filter((l) => l.blockedBy.includes(item.key)).map((l) => l.key)

  // ٤. المواد اللي أضافها بنفسه (متطلبات، أو مواد ثانية من خطته)، وبعدها نشيل المؤجلة.
  //    اللي انقفل عليه متطلبها ما تدخل، واللي دخلت أصلًا من الحمل ما تنحسب مرتين.
  const electives = chosenElectives
    .filter((key) => !thisTerm.has(key) && !done(key) && prereqsOf(key).every(isSatisfied))
    .map((key) => ({ key, hours: courseHours(key) }))
  const keep = (c) => !deferred.includes(c.key)
  const planned = [...late, ...eligible, ...electives].filter(keep)

  const totalHours = planned.reduce((sum, c) => sum + c.hours, 0)
  // الحمل (١٢/١٥/١٩) يحدد كم مادة نحط له تلقائي. وفوقه يقدر يضيف بيده لين حد الجامعة (١٩).
  // فنحذّر لو المواد التلقائية زادت عن الحمل، أو لو الخطة كلها زادت عن ١٩.
  const autoHours = [...late, ...eligible].filter(keep).reduce((sum, c) => sum + c.hours, 0)
  const overLoad = autoHours - maxHours
  const overMax = totalHours - MAX_HOURS
  const overBy = Math.max(0, overLoad, overMax)
  const limit = overMax >= overLoad ? MAX_HOURS : maxHours

  // ٥. لو زادت عن الحد: نقترح مادة ما تقفل أي مادة إجبارية، وساعاتها تكفي.
  // نبدأ بالمتطلبات اللي اختارها، بعدها مواد المستوى الجاي، بعدها مستواك، وآخر شي المتأخرة.
  let deferSuggestion = null
  if (overBy > 0) {
    const currentLevel = student.currentLevel.level
    const rank = (c) => (chosenElectives.includes(c.key) ? 0 : lateKeys.includes(c.key) ? 3 : c.level && c.level !== currentLevel ? 1 : 2)
    const candidates = planned
      .filter((c) => c.hours >= overBy && !blocksMandatory(c.key, courses))
      .sort((a, b) => rank(a) - rank(b) || a.hours - b.hours)
    deferSuggestion = candidates[0]?.key ?? null
  }

  return {
    late: late.filter(keep),
    eligible: eligible.filter(keep),
    locked,
    electives: electives.filter(keep),
    totalHours,
    courseCount: planned.length,
    maxHours,
    remainingHours: Math.max(0, MAX_HOURS - totalHours), // كم يقدر يضيف بيده
    extraHours: Math.max(0, totalHours - maxHours), // كم أضاف فوق الحمل
    overBy,
    limit, // الحد اللي زاد عنه: الحمل أو ١٩
    deferSuggestion,
    inProgress,
    isEmpty: planned.length === 0 && locked.length === 0,
  }
}

// «مواد ثانية من خطتك»: مواد إجبارية متطلباتها خالصة بس ما دخلت الخطة (عشان الحمل).
// يقدر يضيفها بيده من «أضف مادة». المقفلة والمؤجلة والمتأخرة ما تطلع هنا.
export function otherPlanCourses({ student, plan, deferred = [], courses = COURSES }) {
  const status = latestStatusByCourse(student.transcript)
  const done = (key) => status[key] === 'passed' || status[key] === 'in-progress'
  const inPlan = new Set([...plan.late, ...plan.eligible].map((c) => c.key))
  const levels = [student.currentLevel, ...(student.remainingLevels ?? [])]
  const keys = [...new Set(levels.flatMap((l) => l?.courses ?? []))]
  return keys.filter((key) => !inPlan.has(key) && !status[key] && !deferred.includes(key) && (courses[key]?.prereqs ?? []).every(done))
}

// متأخرة = مادة تخصص إجبارية حالتها «ما تجاوزها» أو «انسحب».
function isLate(key, s, courses = COURSES) {
  return (s === 'failed' || s === 'withdrawn') && courses[key]?.type === 'mandatory'
}

// الأقسام اللي ما كمّلها الطالب، وكم باقي من كل قسم.
export function openGroups(groups) {
  return groups
    .filter((g) => g.passed < g.required)
    .map((g) => ({ ...g, remaining: g.required - g.passed }))
}

// الحمل اللي يبيه الطالب هالترم (قصة Should في PRD). «ثقيل» = الحد الأعلى (١٩)، وهو الأصل.
export const LOADS = [
  { key: 'light', label: 'خفيف', hours: 12 },
  { key: 'medium', label: 'متوسط', hours: 15 },
  { key: 'heavy', label: 'ثقيل', hours: MAX_HOURS },
]
export const DEFAULT_LOAD = 'heavy'
export const loadHours = (key) => (LOADS.find((l) => l.key === key) ?? LOADS.find((l) => l.key === DEFAULT_LOAD)).hours

// لو شال الطالب مادة من خطته: وش المواد اللي بتتقفل عليه بسببها؟
// كل مادة متطلبها هذي المادة، وبعدها اللي متطلبها هذيك (سلسلة)، ما عدا اللي خلّصها.
// مرتبة: اللي تتقفل مباشرة أول، بعدها اللي وراها.
export function locksIfRemoved(key, student, courses = COURSES) {
  const status = latestStatusByCourse(student.transcript)
  const locked = []
  const queue = [key]
  while (queue.length > 0) {
    const current = queue.shift()
    for (const [course, info] of Object.entries(courses)) {
      // اختياري التخصص ما نحسبه «يتقفل»: يختار ٣ من ٢٧، فواحد مقفل ما يأخره.
      if (info.type === 'elective' || course === key || locked.includes(course) || status[course] === 'passed' || status[course] === 'in-progress') continue
      if (info.prereqs.includes(current)) {
        locked.push(course)
        queue.push(course)
      }
    }
  }
  return locked
}

// «مراجعة خطتك»: هل الطالب ماشي على خطته الدراسية، ولا انحرف عنها؟
// قواعد واضحة (بدون ذكاء اصطناعي): نقارن اللي شاله بالخطة الكاملة قبل ما يشيل شي.
// - شال مادة متأخرة عليه ← بيتأخر أكثر.
// - شال مادة من مستواه ← خطته الدراسية تحطها هالترم، فبيتأخر عنها.
// - وش المواد اللي بتتقفل عليه بعدين بسبب اللي شاله.
// مواد المستوى اللي بعده (اللي عبّينا فيها الفراغ) إضافة، فشيلها ما يعتبر انحراف.
export function reviewPlan({ student, removed = [], chosenElectives = [], maxHours = MAX_HOURS, courses = COURSES }) {
  const full = buildPlan({ student, chosenElectives, courses, maxHours })
  const currentLevel = student.currentLevel.level
  const removedLate = full.late.filter((c) => removed.includes(c.key))
  const removedLevel = full.eligible.filter((c) => c.level === currentLevel && removed.includes(c.key))
  const behindHours = [...removedLate, ...removedLevel].reduce((sum, c) => sum + c.hours, 0)

  const willLock = []
  for (const c of [...removedLate, ...removedLevel]) {
    for (const key of locksIfRemoved(c.key, student, courses)) {
      if (!willLock.includes(key) && !removed.includes(key)) willLock.push(key)
    }
  }

  return {
    onTrack: behindHours === 0,
    removedLate: removedLate.map((c) => c.key),
    removedLevel: removedLevel.map((c) => c.key),
    behindHours,
    willLock,
  }
}

// «وش تدرس هالترم؟»: المواد اللي ممكن يكون مسجلها الحين، مقسومة.
// student هنا = من ملفاته بس (قبل ما نحط اختياره)، عشان المادة اللي يعيدها تبان في «متأخرة».
// detected = اللي الملف نفسه قال إنه يدرسها (بدون تقدير)، نحددها له من البداية.
export function currentTermOptions(student) {
  const status = latestStatusByCourse(student.transcript)
  const late = Object.keys(status).filter((key) => isLate(key, status[key]))
  const detected = Object.keys(status).filter((key) => status[key] === 'in-progress')

  // كل مادة تطلع مرة وحدة بس، في أول قسم تنتمي له. اللي خلّصها ما تطلع.
  const shown = new Set(late)
  const pick = (keys) => {
    const out = []
    for (const key of keys) {
      if (shown.has(key) || status[key] === 'passed') continue
      shown.add(key)
      out.push(key)
    }
    return out
  }

  // كل المستويات اللي باقي فيها شي، مو بس أول مستوى. «المستوى الحالي» في الكشف = أقل مستوى باقي فيه مادة،
  // فالطالب اللي عليه مادة قديمة (مثلاً من المستوى ٢) يكون فعليًا يدرس مواد مستوى أعلى.
  const levels = student.remainingLevels?.length ? student.remainingLevels : [student.currentLevel]
  const sections = [
    { kind: 'late', keys: late },
    ...levels.map((l) => ({ kind: 'level', level: l.level, keys: pick(l.courses) })),
    { kind: 'university', keys: pick(student.mandatoryUniversity ?? []) },
    // أقسام المتطلبات الجامعية اللي يختار منها (مهارات، قيم…): كل قسم ما كمّله، بخياراته كلها.
    ...openGroups(student.groups ?? []).map((g) => ({ kind: 'group', name: g.name, keys: pick(g.options) })),
    { kind: 'other', keys: pick(detected) }, // الملف قال إنه يدرسها، وما هي في الأقسام اللي فوق
  ].filter((section) => section.keys.length > 0)

  return { sections, detected }
}

// المواد اللي قال إنه يدرسها هالترم ← تقدير «م» (مستمر) في سجله، والخطة تبدأ من اللي بعدها.
// واللي ناوي يحذفها منها ← «ع» (انسحب): تصير متأخرة الترم الجاي، واللي تعتمد عليها تنقفل.
// المادة اللي خلّصها ما نلمسها. واللي رسب فيها قبل ويعيدها الحين، تصير «م».
export function withCurrentCourses(transcript, current, dropping = []) {
  if (!current?.length) return transcript
  const passed = new Set(transcript.filter((t) => gradeStatus(t.grade) === 'passed').map((t) => t.course))
  const taking = current.filter((c) => !passed.has(c))
  const grade = (course) => (dropping.includes(course) ? 'ع' : 'م')
  return [...transcript.filter((t) => !taking.includes(t.course)), ...taking.map((course) => ({ course, grade: grade(course), term: null, name: null }))]
}

// نسبة الإنجاز (تقريبية): الساعات اللي خلّصها ÷ (اللي خلّصها + اللي باقية عليه في ملفاته).
// الباقي = مواد المستويات اللي ما خلّصها + المتطلبات الجامعية الناقصة.
// afterThisTerm = لو نجح في مواد هالترم (اللي حددها).
export function progressSummary(student) {
  const status = latestStatusByCourse(student.transcript)
  const keys = new Set([...student.currentLevel.courses, ...(student.remainingLevels ?? []).flatMap((l) => l.courses)])
  let remaining = 0
  let inProgress = 0
  for (const key of keys) {
    if (status[key] === 'passed') continue
    remaining += courseHours(key)
    if (status[key] === 'in-progress') inProgress += courseHours(key)
  }
  const groups = openGroups(student.groups ?? [])
  for (const g of groups) {
    const each = courseHours(g.options[0]) // ساعات مادة القسم: ٢ للمتطلبات الجامعية، ٣ لاختياري التخصص
    remaining += g.remaining * each
    const taking = g.options.filter((key) => !keys.has(key) && status[key] === 'in-progress').length
    inProgress += Math.min(taking, g.remaining) * each
  }
  const earned = student.summary?.earnedHours ?? 0
  const total = earned + remaining
  const percent = (hours) => (total > 0 ? Math.round((hours / total) * 100) : 0)
  return { earned, total, percent: percent(earned), afterThisTerm: percent(earned + inProgress) }
}

// «لو حذفت هالمادة، وش يصير؟» نقارن خطة الترم الجاي قبل وبعد الحذف.
// student = من ملفاته بس (قبل مواد هالترم). current/dropping = اختياراته.
// يرجّع: chain = كل اللي بينقفل عليه بسببها (سلسلة)، direct = اللي تعتمد عليها مباشرة،
// delays = هل بيتأخر (لو ما تقفل شي، الحذف ما يأخره: ياخذها الترم الجاي وبس)،
// lost = مواد كانت في خطة الترم الجاي وراحت، added = مواد جت بدالها.
export function dropImpact({ student, current, dropping = [], key, chosenElectives = [], deferred = [], maxHours = MAX_HOURS, courses = COURSES }) {
  const make = (drops) => ({ ...student, transcript: withCurrentCourses(student.transcript, current, drops) })
  const before = make(dropping.filter((c) => c !== key))
  const after = make([...new Set([...dropping, key])])
  const keysOf = (p) => [...p.late, ...p.eligible, ...p.electives].map((c) => c.key)
  const planBefore = keysOf(buildPlan({ student: before, chosenElectives, deferred, maxHours, courses }))
  const planAfter = keysOf(buildPlan({ student: after, chosenElectives, deferred, maxHours, courses }))
  const chain = locksIfRemoved(key, before, courses)
  // ساعاته هالترم بعد الحذف (من المواد اللي حددها).
  const hoursLeft = current.filter((c) => c !== key && !dropping.includes(c)).reduce((sum, c) => sum + courseHours(c), 0)
  return {
    hoursLeft,
    underMin: hoursLeft < MIN_HOURS,
    chain,
    direct: chain.filter((c) => courses[c]?.prereqs.includes(key)),
    delays: chain.length > 0,
    lost: planBefore.filter((c) => !planAfter.includes(c)),
    added: planAfter.filter((c) => !planBefore.includes(c) && c !== key),
  }
}
