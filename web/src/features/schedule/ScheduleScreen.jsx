import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BackHeader } from '../../components/BackHeader.jsx'
import { AlertIcon, Spinner } from '../../components/Icons.jsx'
import { useStudent } from '../courses/StudentContext.jsx'
import { buildPlan } from '../courses/plan.js'
import { courseName } from '../../data/studyPlan.js'
import { ar, courseCode, coursesCount } from '../../lib/format.js'
import { DAYS, buildSchedules, examClashes, formatTime, meetingsOf } from './schedule.js'
import { CampusPicker, SectionRow, formatDate, useCampus, useSections } from './sectionsShared.jsx'

// «رتّب جدولك»: ناخذ مواد خطة الترم الجاي، ونرتب منها كل الجداول اللي ما فيها تعارض.
const EARLIEST = [null, 8 * 60, 9 * 60, 10 * 60]
const LATEST = [null, 12 * 60, 14 * 60, 16 * 60]
const HOUR_PX = 44 // نفس --schedule-hour في tokens.css

export default function ScheduleScreen() {
  const { student, chosenElectives, removed, maxHours } = useStudent()
  const plan = buildPlan({ student, chosenElectives, deferred: removed, maxHours })
  const courses = [...plan.late, ...plan.eligible, ...plan.electives].map((c) => c.key)

  const { data, loadError } = useSections()
  const [campus, setCampus] = useCampus()

  const [daysOff, setDaysOff] = useState([])
  const [earliest, setEarliest] = useState(null)
  const [latest, setLatest] = useState(null)
  const [openOnly, setOpenOnly] = useState(false)
  const [index, setIndex] = useState(0)

  const courseKey = courses.join()
  const result = useMemo(
    () => (data && campus ? buildSchedules({ courses, sections: data.sections, campus, filters: { daysOff, earliest, latest, openOnly } }) : null),
    // courses تتغير بس لما تتغير الخطة (courseKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, campus, courseKey, daysOff, earliest, latest, openOnly],
  )
  useEffect(() => setIndex(0), [result])

  const toggleDay = (d) => setDaysOff(daysOff.includes(d) ? daysOff.filter((x) => x !== d) : [...daysOff, d])

  if (loadError) {
    return (
      <Shell>
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما قدرنا نحمّل الشعب</div>
          <div className="alert__body">تأكد من النت وارجع للصفحة.</div>
        </div>
      </Shell>
    )
  }
  if (!data) {
    return (
      <Shell>
        <div className="stack" role="status" style={{ alignItems: 'center', paddingBlock: 'var(--space-4)' }}>
          <Spinner />
          <span className="muted">نجيب الشعب…</span>
        </div>
      </Shell>
    )
  }

  if (!campus) {
    return (
      <Shell>
        <CampusPicker campuses={data.campuses} onPick={setCampus} />
      </Shell>
    )
  }

  const current = result.schedules[index]
  const clashes = current ? examClashes(current.sections) : []

  return (
    <Shell>
      <div className="stack" style={{ gap: 0 }}>
        <div className="muted" style={{ fontWeight: 500 }}>{coursesCount(courses.length)} من خطتك · {data.campuses[campus]}</div>
        <div className="hero-number">
          <span className="display">{ar(result.total)}{result.capped ? '+' : ''}</span>
          <span className="title title--light muted">جدول بدون تعارض</span>
        </div>
        <button type="button" className="link caption muted" onClick={() => setCampus(null)}>غيّر المقر</button>
      </div>

      <section className="card" aria-label="فلاتر الجدول" data-no-capture>
        <span className="bold">أيام الأوف</span>
        <div className="day-toggles" role="group" aria-label="أيام الأوف">
          {DAYS.map((name, d) => (
            <button key={name} type="button" className="day-toggle" aria-pressed={daysOff.includes(d)} onClick={() => toggleDay(d)}>
              {name}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <label className="filter">
            <span className="caption muted">أبدأ من</span>
            <select value={earliest ?? ''} onChange={(e) => setEarliest(e.target.value === '' ? null : Number(e.target.value))}>
              {EARLIEST.map((m) => <option key={m ?? 'any'} value={m ?? ''}>{m === null ? 'أي وقت' : formatTime(m)}</option>)}
            </select>
          </label>
          <label className="filter">
            <span className="caption muted">أخلص قبل</span>
            <select value={latest ?? ''} onChange={(e) => setLatest(e.target.value === '' ? null : Number(e.target.value))}>
              {LATEST.map((m) => <option key={m ?? 'any'} value={m ?? ''}>{m === null ? 'أي وقت' : formatTime(m)}</option>)}
            </select>
          </label>
        </div>
        <label className="consent">
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
          <span>بس الشعب اللي فيها مقاعد</span>
        </label>
        <span className="caption muted">المحاضرات عن بعد ما تدخل في الأيام والأوقات.</span>
      </section>

      {result.missing.length > 0 && (
        <div role="status" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما لها شعب في مقرك هالترم</div>
          <div className="alert__body">{result.missing.map((c) => `«${courseName(c)}»`).join('، ')}. رتبنا لك الباقي.</div>
        </div>
      )}
      {result.blocked.length > 0 && (
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>الفلاتر قفلت مواد</div>
          <div className="alert__body">ما فيه شعبة تمشي مع فلاترك لـ {result.blocked.map((c) => `«${courseName(c)}»`).join('، ')}. خفف الفلاتر.</div>
        </div>
      )}
      {result.blocked.length === 0 && result.total === 0 && (
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما لقينا جدول بدون تعارض</div>
          <div className="alert__body">
            {result.alwaysClash.length > 0
              ? `${result.alwaysClash.map(([a, b]) => `«${courseName(a)}» و«${courseName(b)}»`).join('، ')}: كل شعبهم بنفس الوقت في مقرك. لازم تشيل وحدة منهم من خطتك.`
              : result.dropToFit.length > 0
                ? `ما فيه جدول يجمع موادك كلها. لو شلت وحدة من هذي من خطتك يطلع لك جداول: ${result.dropToFit.map((c) => `«${courseName(c)}»`).join('، ')}.`
                : 'جرّب تشيل فلتر، أو شيل مادة من خطتك.'}
          </div>
        </div>
      )}

      {current && (
        <>
          <div className="pager">
            <button type="button" className="icon-btn" aria-label="الجدول اللي قبل" disabled={index === 0} onClick={() => setIndex(index - 1)}>›</button>
            <span className="row__main" style={{ alignItems: 'center' }}>
              <span className="bold">جدول {ar(index + 1)} من {ar(result.schedules.length)}</span>
              <span className="caption muted">
                {ar(current.days.length)} أيام دوام{current.gaps > 0 ? ` · فراغ ${ar(Math.round(current.gaps / 6) / 10)} ساعة` : ' · بدون فراغات'}
              </span>
            </span>
            <button type="button" className="icon-btn" aria-label="الجدول اللي بعد" disabled={index >= result.schedules.length - 1} onClick={() => setIndex(index + 1)}>‹</button>
          </div>

          <WeekGrid sections={current.sections} />

          {clashes.length > 0 && (
            <div role="alert" className="alert">
              <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>تعارض في الاختبارات النهائية</div>
              <div className="alert__body">{clashes.map(([a, b]) => `«${courseName(a)}» و«${courseName(b)}»`).join('، ')} بنفس الوقت. شوف جدول ثاني.</div>
            </div>
          )}

          <section className="card card--flush" aria-label="شعب هالجدول">
            <div className="card__head"><span className="bold">الشعب</span><span className="row__end caption muted">انسخ الرقم وسجّل فيه</span></div>
            {current.sections.map((s) => <SectionRow key={s.crn} section={s} />)}
          </section>

          <p className="caption muted">المقاعد آخر تحديث: {formatDate(data.updatedAt)}. تأكد منها في الخدمات الذاتية وقت التسجيل.</p>
        </>
      )}
    </Shell>
  )
}

function Shell({ children }) {
  return (
    <main className="screen" style={{ gap: 'var(--space-2)' }}>
      <BackHeader to="/plan" label="رجوع لخطتك"><span className="muted">رتّب جدولك</span></BackHeader>
      {children}
    </main>
  )
}

// جدول الأسبوع: عمود لكل يوم، والمحاضرة الحضورية مربع بطولها. عن بعد تطلع تحت.
function WeekGrid({ sections }) {
  const all = sections.flatMap((s) => meetingsOf(s).map((m) => ({ ...m, course: s.c })))
  const inPerson = all.filter((m) => !m.online)
  const online = all.filter((m) => m.online)
  const from = Math.floor(Math.min(...inPerson.map((m) => m.start), 8 * 60) / 60) * 60
  const to = Math.ceil(Math.max(...inPerson.map((m) => m.end), 12 * 60) / 60) * 60
  const px = (minutes) => ((minutes - from) / 60) * HOUR_PX

  return (
    <section aria-label="جدول الأسبوع" className="stack">
      <div className="week">
        <div className="week__times" style={{ height: px(to) }}>
          {Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60).map((t) => (
            <span key={t} className="week__time" style={{ insetBlockStart: px(t) }}>{ar(((t / 60 + 11) % 12) + 1)}</span>
          ))}
        </div>
        {DAYS.map((name, d) => (
          <div key={name} className="week__day">
            <div className="week__head">{name}</div>
            <div className="week__col" style={{ height: px(to) }}>
              {inPerson
                .filter((m) => m.day === d)
                .map((m) => (
                  <div key={`${m.course}-${m.start}`} className="week__block" style={{ insetBlockStart: px(m.start), height: Math.max(px(m.end) - px(m.start), 18) }} title={`${courseName(m.course)} · ${formatTime(m.start)}–${formatTime(m.end)}`}>
                    {courseCode(m.course)}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
      {online.length > 0 && (
        <div className="caption muted">
          عن بعد: {online.map((m) => `${courseName(m.course)} (${DAYS[m.day]} ${formatTime(m.start)})`).join('، ')}
        </div>
      )}
    </section>
  )
}
