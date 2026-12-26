import { useEffect, useState } from 'react'
import { courseName } from '../../data/studyPlan.js'
import { ar, seatsCount } from '../../lib/format.js'
import { DAYS, formatTime, meetingsOf } from './schedule.js'

// أشياء مشتركة بين «رتّب جدولك» و«الشعب المتوفرة».

// الشعب في ملف ثابت (يتحدّث كل ترم، شوف docs/update-sections.md). نحمّله بس لما تنفتح الصفحة.
const loadSections = () => import('../../data/sections-144820.json').then((m) => m.default)

export function useSections() {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(false)
  useEffect(() => {
    loadSections().then(setData, () => setLoadError(true))
  }, [])
  return { data, loadError }
}

// المقر (طلاب/طالبات): يختاره مرة، وينحفظ في المتصفح.
const CAMPUS_KEY = 'ershodani.campus'
function readCampus() {
  try {
    return localStorage.getItem(CAMPUS_KEY)
  } catch {
    return null
  }
}
export function useCampus() {
  const [campus, setCampusState] = useState(readCampus)
  function setCampus(next) {
    setCampusState(next)
    try {
      if (next) localStorage.setItem(CAMPUS_KEY, next)
      else localStorage.removeItem(CAMPUS_KEY)
    } catch {
      // المتصفح ما سمح: يختاره مرة ثانية بس
    }
  }
  return [campus, setCampus]
}

export function CampusPicker({ campuses, onPick }) {
  return (
    <>
      <div className="stack">
        <h1 className="title">وين تدرس؟</h1>
        <p className="muted">نعرض لك شعب مقرك بس.</p>
      </div>
      <div className="stack">
        {Object.entries(campuses).map(([key, name]) => (
          <button key={key} type="button" className="btn btn--secondary" onClick={() => onPick(key)}>
            {name}
          </button>
        ))}
      </div>
    </>
  )
}

// مواعيد الشعبة بالكلام: «الأحد والثلاثاء ٨:٢٥ ص–١٠:١٠ ص».
// المحاضرات ورا بعض (بينها ١٠ دقايق أو أقل) نجمعها وقت واحد، بعدين نجمع الأيام اللي لها نفس الوقت.
const MERGE_GAP = 10
export function meetingsText(section) {
  const byDay = {}
  for (const m of meetingsOf(section)) (byDay[m.day] ??= []).push(m)
  const merged = []
  for (const list of Object.values(byDay)) {
    list.sort((a, b) => a.start - b.start)
    let cur = { ...list[0] }
    for (const m of list.slice(1)) {
      if (m.online === cur.online && m.start - cur.end <= MERGE_GAP) cur.end = Math.max(cur.end, m.end)
      else {
        merged.push(cur)
        cur = { ...m }
      }
    }
    merged.push(cur)
  }
  const byTime = {}
  for (const m of merged.sort((a, b) => a.day - b.day)) {
    const k = `${m.start}-${m.end}-${m.online}`
    ;(byTime[k] ??= { ...m, days: [] }).days.push(m.day)
  }
  return Object.values(byTime)
    .map((m) => `${m.days.map((d) => DAYS[d]).join(' و')} ${formatTime(m.start)}–${formatTime(m.end)}${m.online ? ' (عن بعد)' : ''}`)
    .join(' · ')
}

// showTimes: نكتب الأيام والأوقات (في «الشعب المتوفرة»؛ في «رتّب جدولك» الجدول يوضحها).
export function SectionRow({ section: s, showTimes = false }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(s.crn)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // المتصفح ما سمح بالنسخ: الرقم ظاهر قدامه
    }
  }
  return (
    <div className="row row--pad row--inset">
      <span className="row__main">
        <span className="semibold">{showTimes ? `شعبة ${ar(s.s)}` : courseName(s.c)}</span>
        {showTimes && <span className="caption">{s.m.length ? meetingsText(s) : 'وقتها ما تحدد للحين'}</span>}
        <span className="caption muted">
          {[
            !showTimes && `شعبة ${ar(s.s)}`,
            s.t,
            seatsText(s),
            !showTimes && s.m.length === 0 && 'وقتها ما تحدد للحين',
            s.x?.date && `الاختبار ${formatDate(s.x.date)} ${formatTime(Number(s.x.b.slice(0, 2)) * 60 + Number(s.x.b.slice(2)))}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      <button type="button" className="crn" onClick={copy} aria-label={`انسخ رقم الشعبة ${s.crn}`}>
        <span dir="ltr">{copied ? 'انتسخ ✓' : s.crn}</span>
      </button>
    </div>
  )
}

export function seatsText(s) {
  if (s.closed) return 'مقفلة'
  return s.seats > 0 ? seatsCount(s.seats) : 'مليانة'
}

export function formatDate(value) {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(value))
  } catch {
    return value
  }
}
