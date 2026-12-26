import { useEffect, useMemo, useRef, useState } from 'react'
import { BackHeader } from '../../components/BackHeader.jsx'
import { AlertIcon, Spinner } from '../../components/Icons.jsx'
import { useStudent } from '../courses/StudentContext.jsx'
import { buildPlan } from '../courses/plan.js'
import { COURSES, MAX_HOURS, UNIVERSITY_COURSES, courseHours, courseName } from '../../data/studyPlan.js'
import { shareOrDownload } from '../../lib/saveImage.js'
import { ar, courseCode, coursesCount, daysCount, hoursCount } from '../../lib/format.js'
import { DAYS, buildSchedules, clashWith, examClashes, examClashWith, fillSchedule, formatTime, meetingsOf, PRAYER_BREAKS, searchCourses, sectionsText } from './schedule.js'
import { CampusPicker, SectionRow, formatDate, meetingsText, seatsText, useCampus, useSections } from './sectionsShared.jsx'

// «رتّب جدولك»: الطالب يشوف مواد خطته فوق، يضغط مادة وتطلع شعبها، ويختار الشعبة اللي تناسبه.
// الشعب اللي تتعارض مع اختياراته تنطفي. وزر «كمّل لي الباقي» يرتب باقي المواد حول اختياراته.
// بعد «رتّب لي جدول» يقلّب بالأسهم بين كل الجداول الممكنة (الأحسن أول).
// الجدول تحت: خطوط كل نص ساعة، وبريك الصلاة (الظهر والعصر).
// free (رابط /schedule/free): بدون ملفات. الطالب يدوّر على مواده بنفسه ويضيفها، وارشدني ما يقترح شي.

export default function ScheduleScreen({ free = false }) {
  const { student, chosenElectives, removed, maxHours } = useStudent()
  const { data, loadError } = useSections()
  const [freeCourses, setFreeCourses] = useFreeCourses(data?.term)
  const courses = free ? freeCourses : planCourses(buildPlan({ student, chosenElectives, deferred: removed, maxHours }))

  const [campus, setCampus] = useCampus()
  const [savedPicks, setPicks] = usePicks(data?.term, campus, data?.sections, free)
  // الشعب المحفوظة لمواد ما عادت في خطته (شالها من «خطتك») ما تطلع، ولا تدخل في الجدول.
  const picks = useMemo(() => savedPicks.filter((p) => courses.includes(p.c)), [savedPicks, courses])
  const [active, setActive] = useState(null)
  const [openOnly, setOpenOnly] = useState(false)
  const [fillFailed, setFillFailed] = useState(null) // ليش ما قدرنا نكمّل (نص)، أو null
  // الجداول اللي طلعت من «رتّب لي جدول»، ورقم اللي يشوفه الحين. يختفي أول ما يغيّر شعبة بيده.
  const [browse, setBrowse] = useState(null) // { options, capped, index } أو null

  useEffect(() => {
    if (active && !courses.includes(active)) setActive(null)
    else if (!active && courses.length) setActive(courses.find((c) => !picks.some((p) => p.c === c)) ?? courses[0])
  }, [active, courses, picks])

  if (loadError) {
    return (
      <Shell free={free}>
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما قدرنا نحمّل الشعب</div>
          <div className="alert__body">تأكد من النت وارجع للصفحة.</div>
        </div>
      </Shell>
    )
  }
  if (!data) {
    return (
      <Shell free={free}>
        <div className="stack" role="status" style={{ alignItems: 'center', paddingBlock: 'var(--space-4)' }}>
          <Spinner />
          <span className="muted">نجيب الشعب…</span>
        </div>
      </Shell>
    )
  }
  if (!campus) {
    return (
      <Shell free={free}>
        <CampusPicker campuses={data.campuses} onPick={setCampus} />
      </Shell>
    )
  }

  const pick = (section) => {
    setFillFailed(null)
    setBrowse(null)
    setPicks([...picks.filter((p) => p.c !== section.c), section])
    // نروح للمادة الجاية اللي ما اخترنا لها
    const next = courses.find((c) => c !== section.c && !picks.some((p) => p.c === c))
    if (next) setActive(next)
  }
  const unpick = (course) => {
    setBrowse(null)
    setPicks(picks.filter((p) => p.c !== course))
  }
  const addCourse = (key) => {
    setFillFailed(null)
    setFreeCourses([...freeCourses, key])
    setActive(key)
  }
  const removeCourse = (key) => {
    setFillFailed(null)
    setBrowse(null)
    setFreeCourses(freeCourses.filter((c) => c !== key))
    setPicks(picks.filter((p) => p.c !== key))
    setActive(null)
  }
  const showOption = (index) => {
    setBrowse({ ...browse, index })
    setPicks(browse.options[index].sections)
  }
  const fillRest = () => {
    const result = fillSchedule({ picked: picks, courses, sections: data.sections, campus, filters: { openOnly } })
    if (result.picks) {
      setPicks(result.picks)
      setBrowse({ options: result.options, capped: result.capped, index: 0 })
      setFillFailed(null)
      return
    }
    // ليش؟ نجرب بدون اختياراته: لو حتى كذا ما فيه جدول، المشكلة في المواد نفسها مو في اختياره.
    const all = buildSchedules({ courses, sections: data.sections, campus, filters: { openOnly }, limit: 1 })
    const names = (keys) => keys.map((c) => `«${courseName(c)}»`).join('، ')
    const mine = free ? 'موادك' : 'خطتك'
    if (all.total > 0) setFillFailed('الشعب اللي اخترتها تسكّر على باقي المواد. جرّب تغيّر شعبة وحدة منها.')
    else if (all.alwaysClash.length) setFillFailed(`${all.alwaysClash.map(([a, b]) => `«${courseName(a)}» و«${courseName(b)}»`).join('، ')}: كل شعبهم بنفس الوقت في مقرك. لازم تشيل وحدة منهم من ${mine}.`)
    else if (all.examClash.length) setFillFailed(`${all.examClash.map(([a, b]) => `«${courseName(a)}» و«${courseName(b)}»`).join('، ')}: اختبارهم النهائي بنفس الوقت. لازم تشيل وحدة منهم من ${mine}.`)
    else if (all.dropToFit.length) setFillFailed(`موادك كلها ما تجتمع في جدول واحد. لو شلت وحدة من هذي من ${mine} يطلع لك جدول: ${names(all.dropToFit)}.`)
    else setFillFailed('ما لقينا جدول يجمع موادك كلها في مقرك.')
  }

  const sectionsOf = (course) => data.sections.filter((s) => s.c === course && s.g === campus && (!openOnly || s.seats > 0))
    .sort((a, b) => Boolean(a.closed) - Boolean(b.closed)) // المقفلة تحت
  const pickedOf = (course) => picks.find((p) => p.c === course)
  const left = courses.filter((c) => !pickedOf(c))
  const hours = picks.reduce((sum, p) => sum + courseHours(p.c), 0)
  const allHours = courses.reduce((sum, c) => sum + courseHours(c), 0)
  const clashes = examClashes(picks)
  const closedPicks = picks.filter((p) => p.closed)
  const lastEnd = Math.max(0, ...picks.flatMap(meetingsOf).filter((m) => !m.online).map((m) => m.end))

  return (
    <Shell free={free}>
      <div className="stack" style={{ gap: 0 }}>
        <h1 className="title">{free ? 'اختر موادك وشعبها' : 'اختر شعبك'}</h1>
        <span className="caption muted">{data.campuses[campus]} · {ar(data.termName)}</span>
        <button type="button" className="link caption muted" onClick={() => setCampus(null)}>غيّر المقر</button>
      </div>

      {free && <CourseSearch sections={data.sections} campus={campus} added={courses} onAdd={addCourse} />}
      {free && courses.length === 0 && <p className="caption muted">دوّر على موادك وضيفها، وبعدها اختر شعبة كل مادة.</p>}
      {free && allHours > MAX_HOURS && (
        <p className="caption warn" role="status">موادك {hoursCount(allHours)}، والحد {hoursCount(MAX_HOURS)} بالترم.</p>
      )}

      {/* المواد: زر لكل مادة، وعليه ✓ لو اخترت شعبتها */}
      {courses.length > 0 && <div className="course-tabs" role="tablist" aria-label={free ? 'موادك' : 'مواد خطتك'}>
        {courses.map((c) => {
          const p = pickedOf(c)
          return (
            <button key={c} type="button" role="tab" aria-selected={active === c} className={p ? 'course-tab course-tab--done' : 'course-tab'} onClick={() => setActive(c)}>
              <span className="semibold">{courseCode(c)}</span>
              <span className="caption">{p ? `✓ شعبة ${ar(p.s)}` : 'ما اخترت'}</span>
            </button>
          )
        })}
      </div>}

      {active && (
        <section className="card card--flush" aria-label={`شعب ${courseName(active)}`}>
          <div className="card__head">
            <span className="bold">{courseName(active)}</span>
            <span className="row__end caption muted">{hoursCount(courseHours(active))}</span>
          </div>
          {free && (
            <button type="button" className="link caption muted" style={{ paddingInline: 'var(--space-2)', alignSelf: 'flex-start' }} onClick={() => removeCourse(active)}>شيل المادة</button>
          )}
          <label className="consent" style={{ paddingInline: 'var(--space-2)' }}>
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
            <span>بس الشعب اللي فيها مقاعد</span>
          </label>
          {sectionsOf(active).length === 0 && <p className="caption muted" style={{ padding: '0 var(--space-2) var(--space-2)' }}>ما لها شعب في مقرك هالترم{openOnly ? ' فيها مقاعد' : ''}.</p>}
          {sectionsOf(active).map((s) => {
            const isPicked = pickedOf(active)?.crn === s.crn
            const clash = clashWith(s, picks)
            const examClash = clash ? null : examClashWith(s, picks)
            const ends = Math.max(0, ...meetingsOf(s).filter((m) => !m.online).map((m) => m.end))
            return (
              <div key={s.crn} className={isPicked ? 'pick-row pick-row--on' : s.closed || clash || examClash ? 'pick-row pick-row--off' : 'pick-row'}>
                <span className="row__main">
                  <span className="semibold">شعبة {ar(s.s)}{s.t ? <span className="caption muted"> · {s.t}</span> : null}</span>
                  <span className="caption">{s.m.length ? meetingsText(s) : 'وقتها ما تحدد للحين'}</span>
                  <span className="caption muted">
                    {[seatsText(s), ends ? `تخلص ${formatTime(ends)}` : null].filter(Boolean).join(' · ')}
                  </span>
                  {clash && <span className="caption warn">تتعارض مع «{courseName(clash)}»</span>}
                  {examClash && <span className="caption warn">اختبارها النهائي مع «{courseName(examClash)}»</span>}
                </span>
                {isPicked ? (
                  <button type="button" className="pick-btn pick-btn--on" onClick={() => unpick(active)}>مختارة ✓</button>
                ) : (
                  <button type="button" className="pick-btn" disabled={Boolean(s.closed || clash || examClash)} onClick={() => pick(s)}>{s.closed ? 'مقفلة' : 'اختارها'}</button>
                )}
              </div>
            )
          })}
        </section>
      )}

      <div className="stack">
        {left.length > 0 && (
          <button type="button" className="btn btn--primary" onClick={fillRest}>
            ✨ {picks.length ? 'كمّل لي الباقي' : 'رتّب لي جدول'} ({coursesCount(left.length)})
          </button>
        )}
        {fillFailed && (
          <div role="alert" className="alert">
            <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما قدرنا نرتب جدول</div>
            <div className="alert__body">{fillFailed}</div>
          </div>
        )}
        {picks.length > 0 && (
          <button type="button" className="btn btn--text" onClick={() => { setBrowse(null); setPicks([]) }}>امسح اختياراتي</button>
        )}
      </div>

      {browse && <BrowseBar browse={browse} onShow={showOption} />}

      {/* ملخص الجدول */}
      {courses.length > 0 && <div className="tt-summary" role="status">
        <span>{ar(picks.length)} من {coursesCount(courses.length)}</span>
        <span>{hoursCount(hours)}</span>
        {lastEnd > 0 && <span>آخر محاضرة تخلص {formatTime(lastEnd)}</span>}
      </div>}

      <Timetable sections={picks} />

      {closedPicks.length > 0 && (
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>فيه شعبة قفلت</div>
          <div className="alert__body">{closedPicks.map((s) => `«${courseName(s.c)}» شعبة ${ar(s.s)}`).join('، ')}: ما عادت تطلع في الخدمات الذاتية. لو ما سجلت فيها، اختر غيرها.</div>
        </div>
      )}

      {clashes.length > 0 && (
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>تعارض في الاختبارات النهائية</div>
          <div className="alert__body">{clashes.map(([a, b]) => `«${courseName(a)}» و«${courseName(b)}»`).join('، ')} بنفس الوقت. غيّر شعبة وحدة منهم.</div>
        </div>
      )}

      {picks.length > 0 && (
        <section className="card card--flush" aria-label="شعبك">
          <div className="card__head"><span className="bold">شعبك</span><span className="row__end caption muted">انسخ الرقم وسجّل فيه</span></div>
          {picks.map((s) => <SectionRow key={s.crn} section={s} />)}
          {/* المفتاح يتغيّر مع الشعب، عشان «انتسخت» ما تبقى بعد ما يغيّر */}
          <CopyAll key={picks.map((s) => s.crn).join()} sections={picks} />
        </section>
      )}

      <p className="caption muted">المقاعد آخر تحديث: {formatDate(data.updatedAt)}. تأكد منها في الخدمات الذاتية وقت التسجيل.</p>
    </Shell>
  )
}

// ينسخ كل الشعب مرة وحدة مرتبة: المادة ورقمها والرقم المرجعي والشعبة والدكتور.
function CopyAll({ sections }) {
  const [state, setState] = useState('idle') // idle | copied | failed
  async function copy() {
    try {
      await navigator.clipboard.writeText(sectionsText(sections, courseName))
      setState('copied')
      setTimeout(() => setState('idle'), 2000)
    } catch {
      setState('failed')
    }
  }
  return (
    <div className="stack" style={{ padding: 'var(--space-2)', gap: 'var(--space-1)' }}>
      <button type="button" className="btn btn--secondary" onClick={copy}>
        {state === 'copied' ? 'انتسخت كلها ✓' : `انسخ كل الأرقام المرجعية (${ar(sections.length)})`}
      </button>
      {state === 'failed' && <span className="caption warn" role="alert">ما قدرنا ننسخ. اضغط على كل رقم وانسخه لحاله.</span>}
    </div>
  )
}

// ‹ جدول ٣ من ٤٢ ›: يقلّب بين الجداول. في RTL أول زر يطلع يمين، فهو «اللي قبل».
function BrowseBar({ browse, onShow }) {
  const { options, capped, index } = browse
  const o = options[index]
  const about = `${daysCount(o.days.length)} دوام · ${gapText(o.gaps)}` // وقت آخر محاضرة مكتوب تحت في الملخص
  if (options.length === 1) {
    return <p className="caption muted" role="status">هذا الجدول الوحيد اللي يمشي مع موادك · {about}</p>
  }
  return (
    <div className="tt-browse" role="group" aria-label="الجداول الممكنة">
      <button type="button" className="tt-browse__arrow" aria-label="الجدول اللي قبل" disabled={index === 0} onClick={() => onShow(index - 1)}>›</button>
      <div className="tt-browse__mid" aria-live="polite">
        <span className="semibold">جدول {ar(index + 1)} من {ar(options.length)}{capped ? '+' : ''}</span>
        <span className="caption muted">{about}</span>
      </div>
      <button type="button" className="tt-browse__arrow" aria-label="الجدول اللي بعده" disabled={index === options.length - 1} onClick={() => onShow(index + 1)}>‹</button>
    </div>
  )
}

// فراغ بين المحاضرات في الأسبوع كله: «بدون فراغ» / «فراغ ٤٥ دقيقة» / «فراغ ٣ ساعات» / «فراغ ٢٫٥ ساعة»
function gapText(minutes) {
  if (minutes === 0) return 'بدون فراغ'
  if (minutes < 60) return `فراغ ${ar(minutes)} دقيقة`
  const hours = Math.round(minutes / 30) / 2
  return `فراغ ${Number.isInteger(hours) ? hoursCount(hours) : `${ar(hours)} ساعة`}`
}

// مواد خطته للترم الجاي (لما رفع ملفاته).
const planCourses = (plan) => [...plan.late, ...plan.eligible, ...plan.electives].map((c) => c.key)

// البحث في «بدون ملفات»: بس مواد خطة نظم المعلومات والمتطلبات الجامعية (اللي نعرف أسماءها).
const knownName = (key) => (COURSES[key] || UNIVERSITY_COURSES[key] ? courseName(key) : null)

function CourseSearch({ sections, campus, added, onAdd }) {
  const [query, setQuery] = useState('')
  const results = searchCourses({ query, sections, campus, nameOf: knownName, exclude: added })
  return (
    <div className="stack" style={{ gap: 'var(--space-1)' }}>
      <div className="field">
        <label htmlFor="course-search">دوّر على مادة</label>
        <input id="course-search" type="search" value={query} placeholder="اسم المادة أو رمزها، مثل «قواعد» أو «نال 1220»" autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
      </div>
      {query.trim() && (
        <div className="card card--flush" aria-live="polite">
          {results.length === 0 && <p className="caption muted" style={{ padding: 'var(--space-2)' }}>ما لقينا مادة بهالاسم لها شعب في مقرك.</p>}
          {results.map((c) => (
            <button key={c.key} type="button" className="row row--pad row--inset search-row" onClick={() => { onAdd(c.key); setQuery('') }}>
              <span className="row__main">
                <span className="semibold">{c.name}</span>
                <span className="caption muted">{courseCode(c.key)} · {hoursCount(courseHours(c.key))}</span>
              </span>
              <span className="row__end search-row__add semibold">+ ضيف</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// المواد اللي ضافها في «بدون ملفات»: تنحفظ في جهازه (لكل ترم).
function useFreeCourses(term) {
  const key = term ? `ershodani.freeCourses.${term}` : null
  const [list, setList] = useState([])
  useEffect(() => {
    if (!key) return
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '[]')
      setList(Array.isArray(saved) ? saved.filter((c) => typeof c === 'string') : [])
    } catch {
      setList([])
    }
  }, [key])
  const save = (next) => {
    setList(next)
    try {
      if (key) localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // المتصفح ما سمح: تبقى لين يسكّر الصفحة
    }
  }
  return [list, save]
}

function Shell({ free, children }) {
  const { hasRecord } = useStudent()
  // بدون ملفات: يرجع للرفع (الرئيسية تحتاج ملفاته).
  const back = !free || hasRecord ? { to: '/home', label: 'رجوع للرئيسية' } : { to: '/upload', label: 'رجوع' }
  return (
    <main className="screen" style={{ gap: 'var(--space-2)' }}>
      <BackHeader to={back.to} label={back.label}><span className="muted">رتّب جدولك</span></BackHeader>
      {children}
    </main>
  )
}

// اختياراته تنحفظ في المتصفح (لكل ترم ومقر)، عشان لو طلع ورجع يلقاها.
function usePicks(term, campus, sections, free) {
  const key = term && campus ? `ershodani.picks.${free ? 'free.' : ''}${term}.${campus}` : null
  const [crns, setCrns] = useState([])
  useEffect(() => {
    if (!key) return
    try {
      setCrns(JSON.parse(localStorage.getItem(key) ?? '[]'))
    } catch {
      setCrns([])
    }
  }, [key])
  const picks = useMemo(() => crns.map((crn) => sections?.find((s) => s.crn === crn)).filter(Boolean), [crns, sections])
  const setPicks = (list) => {
    const next = list.map((s) => s.crn)
    setCrns(next)
    try {
      if (key) localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // المتصفح ما سمح: تبقى لين يسكّر الصفحة
    }
  }
  return [picks, setPicks]
}

// يحفظ الجدول كامل (كل الأيام، حتى اللي برا الشاشة) صورة.
const IMAGE_WIDTH = 900

function SaveImage({ target }) {
  const [state, setState] = useState('idle') // idle | loading | done | error
  async function save() {
    if (state === 'loading') return
    setState('loading')
    try {
      const { toBlob } = await import('html-to-image')
      const node = target.current
      // نعرّض الجدول نفسه لحظة التصوير: الصورة تنسخ مقاسات العناصر زي ما هي على الشاشة.
      node.style.minWidth = `${IMAGE_WIDTH}px`
      let blob
      try {
        blob = await toBlob(node, { pixelRatio: 2, backgroundColor: getComputedStyle(node.parentElement).backgroundColor })
      } finally {
        node.style.minWidth = ''
      }
      await shareOrDownload(blob, 'jadwali.png', 'جدولي')
      setState('done')
      setTimeout(() => setState('idle'), 3000)
    } catch (error) {
      // سكّر نافذة المشاركة بنفسه؟ هذا مو خطأ.
      if (error?.name === 'AbortError') return setState('idle')
      console.error('[Ershodani] Could not save the schedule image:', error)
      setState('error')
    }
  }
  const label = { idle: 'احفظ الجدول صورة', loading: 'نجهّز الصورة…', done: 'انحفظت ✓', error: 'ما زبطت، جرّب مرة ثانية' }[state]
  return <button type="button" className="btn btn--secondary" onClick={save}>{label}</button>
}

// ---------- الجدول ----------
const PX_PER_MIN = 1.6 // ساعة = ٩٦ بكسل: يكفي نكتب اسم المادة والوقت داخل المربع

function Timetable({ sections }) {
  const tableRef = useRef(null)
  const meetings = sections.flatMap((s) => meetingsOf(s).map((m) => ({ ...m, section: s })))
  const from = Math.floor(Math.min(8 * 60, ...meetings.map((m) => m.start)) / 30) * 30
  const to = Math.ceil(Math.max(16 * 60, ...meetings.map((m) => m.end)) / 30) * 30
  const y = (minutes) => (minutes - from) * PX_PER_MIN
  const slots = Array.from({ length: (to - from) / 30 }, (_, i) => from + i * 30)

  return (
    <section aria-label="جدول الأسبوع" className="stack">
      <div className="tt-scroll">
        <div className="tt" ref={tableRef}>
          <div className="tt__times">
            <div className="tt__head" />
            <div className="tt__col" style={{ height: y(to) }}>
              {slots.map((t) => (
                <span key={t} className="tt__time" style={{ insetBlockStart: y(t) }}>{formatTime(t)}</span>
              ))}
            </div>
          </div>
          {DAYS.map((name, d) => (
            <div key={name} className="tt__day">
              <div className="tt__head">{name}</div>
              <div className="tt__col" style={{ height: y(to) }}>
                {slots.map((t) => <div key={t} className={t % 60 === 0 ? 'tt__line tt__line--hour' : 'tt__line'} style={{ insetBlockStart: y(t) }} />)}
                {PRAYER_BREAKS.map((p) => (
                  <div key={p.label} className="tt__prayer" style={{ insetBlockStart: y(p.start), height: (p.end - p.start) * PX_PER_MIN }}>
                    {d === 0 && <span>{p.label}</span>}
                  </div>
                ))}
                {meetings
                  .filter((m) => m.day === d)
                  .map((m) => (
                    <div key={`${m.section.crn}-${m.start}`} className={m.online ? 'tt__block tt__block--online' : 'tt__block'} style={{ insetBlockStart: y(m.start), height: Math.max(y(m.end) - y(m.start), 44) }}>
                      <span className="tt__name">{courseCode(m.section.c)} · {courseName(m.section.c)}</span>
                      <span>شعبة {ar(m.section.s)}{m.online ? ' · عن بعد' : ''}</span>
                      <span>{formatTime(m.start)}–{formatTime(m.end)}</span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {meetings.length > 0 && <SaveImage target={tableRef} />}
      <span className="caption muted">بريك الظهر ١٢:٠٠–١:٠٠ م، وبريك العصر ٣:١٠–٣:٤٥ م. {sections.length === 0 && 'اختر شعبة من فوق وتطلع هنا.'}</span>
    </section>
  )
}
