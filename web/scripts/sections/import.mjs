// يحوّل الملف اللي نزّله زر «صدّر الشعب» (ssb-sections-<الترم>.json) لملف الشعب حق الموقع.
//   npm run sections:import -- "C:/Users/.../Downloads/ssb-sections-144820.json"
// يكتب web/src/data/sections-<الترم>.json، ويطبع وش تغيّر عن الملف القديم.
import fs from 'node:fs'
import { COURSES } from '../../src/data/studyPlan.js'

const exportPath = process.argv[2]
if (!exportPath) {
  console.error('اكتب مسار الملف: npm run sections:import -- <ssb-sections-....json>')
  process.exit(1)
}
const exp = JSON.parse(fs.readFileSync(exportPath, 'utf8'))
const dataDir = new URL('../../src/data/', import.meta.url)
const termFile = new URL(`sections-${exp.term}.json`, dataDir)
const existing = fs.readdirSync(dataDir).filter((f) => /^sections-\d+\.json$/.test(f)).sort().pop()
const old = JSON.parse(fs.readFileSync(new URL(existing, dataDir), 'utf8'))
const sameTerm = old.term === exp.term

const SEASON = { 10: 'الأول', 20: 'الثاني', 40: 'الصيفي' }
const termName = sameTerm ? old.termName : `الفصل الدراسي ${SEASON[exp.term.slice(4)] ?? ''} ${exp.term.slice(0, 4)}`
// اسم المقر يتغيّر شوي (مسافة زايدة أو ناقصة)، فنعرفه من الكلمة: «طالبات» أو «طلاب».
const campusOf = (name = '') => (name.includes('طالبات') ? 'f' : name.includes('طلاب') ? 'm' : null)

const code = (r) => `${r.subject === 'قرا' ? 'قرأ' : r.subject} ${r.number}` // القرآن: «قرا» في الخدمات الذاتية
const wanted = (c) => c.endsWith(' 1001') || c in COURSES
const bridge = (s) => s.includes('تج') || /^B\d+$/.test(s) // التجسير: مو لطلاب الانتظام
// التاريخ يجي «31/May/2027» أو «05/31/2027».
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n) => String(n).padStart(2, '0')
function isoDate(d) {
  const [a, b, y] = d.split('/')
  const month = MONTHS.indexOf(b.slice(0, 3).toLowerCase())
  if (month >= 0) return `${y}-${pad(month + 1)}-${pad(a)}`
  return `${y}-${pad(a)}-${pad(b)}`
}

const skipped = { bridge: 0, otherCampus: 0, notInPlan: 0 }
const sections = []
for (const r of exp.rows) {
  const c = code(r)
  if (!wanted(c)) { skipped.notInPlan++; continue }
  if (bridge(r.s)) { skipped.bridge++; continue }
  const g = campusOf(r.campus)
  if (!g) { skipped.otherCampus++; continue }
  // المحاضرات اللي بنفس الوقت نجمع أيامها في سطر واحد، مثل الملف القديم: [[3,4],"1110","1200",0]
  const m = []
  for (const mt of r.meetings.filter((x) => x.type !== 'EXAM' && x.b && x.e && x.days.length)) {
    const online = (mt.room ?? '').includes('عن بعد') ? 1 : 0
    const same = m.find(([, b, e, o]) => b === mt.b && e === mt.e && o === online)
    if (same) same[0] = [...new Set([...same[0], ...mt.days])].sort()
    else m.push([[...mt.days], mt.b, mt.e, online])
  }
  const exam = r.meetings.find((mt) => mt.type === 'EXAM' && mt.start && mt.b && mt.e)
  const x = exam ? { date: isoDate(exam.start), b: exam.b, e: exam.e } : null
  sections.push({ c, crn: r.crn, s: r.s, g, seats: r.seats, max: r.max, t: r.t ?? null, m, x })
}

// الشعبة المليانة أو اللي سكّرها القسم تختفي من الخدمات الذاتية. ما نحذفها، نخليها وعليها «مقفلة».
// (لو الملف ناقص، ما نقدر نفرّق، فننبّه في التقرير تحت: incomplete.)
if (sameTerm) {
  const found = new Set(sections.map((s) => s.crn))
  for (const s of old.sections) if (!found.has(s.crn)) sections.push({ ...s, seats: 0, closed: true })
}

// نرتب مثل الملف القديم، والجديد في الآخر.
const order = new Map(old.sections.map((s, i) => [s.crn, i]))
sections.sort((a, b) => (order.get(a.crn) ?? 1e9) - (order.get(b.crn) ?? 1e9) || a.c.localeCompare(b.c) || a.s.localeCompare(b.s))

const oldBy = new Map(old.sections.map((s) => [s.crn, s]))
const newBy = new Map(sections.map((s) => [s.crn, s]))
// نقارن الأوقات بدون ما يهم ترتيبها أو تجميع الأيام: كل يوم بوقته.
const slots = (m) => (m ?? []).flatMap(([days, b, e, o]) => days.map((d) => `${d}-${b}-${e}-${o}`)).sort()
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const report = {
  incomplete: exp.short ?? 'ما انفحص (زر قديم)',
  term: exp.term, exportedAt: exp.exportedAt, sections: { old: old.sections.length, new: sections.length },
  withLecturer: sections.filter((s) => s.t).length,
  full: sections.filter((s) => s.seats <= 0 && !s.closed).length,
  closed: sections.filter((s) => s.closed).length,
  skipped,
}
if (sameTerm) {
  const kept = sections.filter((s) => oldBy.has(s.crn) && !s.closed)
  Object.assign(report, {
    added: sections.filter((s) => !oldBy.has(s.crn)).map((s) => `${s.g} ${s.c} ${s.s}`),
    newlyClosed: sections.filter((s) => s.closed && !oldBy.get(s.crn)?.closed).map((s) => `${s.g} ${s.c} ${s.s}`),
    seatsChanged: kept.filter((s) => s.seats !== oldBy.get(s.crn).seats || s.max !== oldBy.get(s.crn).max).length,
    lecturerAdded: kept.filter((s) => s.t && !oldBy.get(s.crn).t).length,
    lecturerChanged: kept.filter((s) => s.t && oldBy.get(s.crn).t && s.t !== oldBy.get(s.crn).t).map((s) => `${s.c} ${s.s}: ${oldBy.get(s.crn).t} ← ${s.t}`),
    timesChanged: kept.filter((s) => !same(slots(s.m), slots(oldBy.get(s.crn).m))).map((s) => `${s.g} ${s.c} ${s.s}`),
    examChanged: kept.filter((s) => !same(s.x, oldBy.get(s.crn).x)).map((s) => `${s.g} ${s.c} ${s.s}`),
  })
}

fs.writeFileSync(termFile, JSON.stringify({ term: exp.term, termName, updatedAt: exp.exportedAt, campuses: old.campuses, sections }))
console.log(JSON.stringify(report, null, 1))
if (!sameTerm) console.log(`\nترم جديد: غيّر loadSections في src/features/schedule/sectionsShared.jsx إلى sections-${exp.term}.json واحذف ${existing}.`)
