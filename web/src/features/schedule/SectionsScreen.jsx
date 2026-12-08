import { useState } from 'react'
import { BackHeader } from '../../components/BackHeader.jsx'
import { AlertIcon, ChevronDownIcon, Spinner } from '../../components/Icons.jsx'
import { useStudent } from '../courses/StudentContext.jsx'
import { buildPlan } from '../courses/plan.js'
import { courseName } from '../../data/studyPlan.js'
import { ar, courseCode, sectionsCount } from '../../lib/format.js'
import { CampusPicker, SectionRow, formatDate, useCampus, useSections } from './sectionsShared.jsx'

// «الشعب المتوفرة»: لكل مادة في خطة الترم الجاي، شعبها في مقره (الأيام، الأوقات، المحاضر، المقاعد، الاختبار).
// للطالب اللي يبي يختار شعبه بيده، بدون ما يرتب جدول كامل.
export default function SectionsScreen() {
  const { student, chosenElectives, removed, maxHours } = useStudent()
  const plan = buildPlan({ student, chosenElectives, deferred: removed, maxHours })
  const courses = [...plan.late, ...plan.eligible, ...plan.electives].map((c) => c.key)

  const { data, loadError } = useSections()
  const [campus, setCampus] = useCampus()
  const [open, setOpen] = useState(null) // المادة المفتوحة
  const [openOnly, setOpenOnly] = useState(false)

  return (
    <main className="screen" style={{ gap: 'var(--space-2)' }}>
      <BackHeader to="/home" label="رجوع للرئيسية"><span className="muted">الشعب المتوفرة</span></BackHeader>

      {loadError && (
        <div role="alert" className="alert">
          <div className="alert__title"><span className="warn"><AlertIcon size={18} /></span>ما قدرنا نحمّل الشعب</div>
          <div className="alert__body">تأكد من النت وارجع للصفحة.</div>
        </div>
      )}
      {!data && !loadError && (
        <div className="stack" role="status" style={{ alignItems: 'center', paddingBlock: 'var(--space-4)' }}>
          <Spinner />
          <span className="muted">نجيب الشعب…</span>
        </div>
      )}
      {data && !campus && <CampusPicker campuses={data.campuses} onPick={setCampus} />}

      {data && campus && (
        <>
          <div className="stack" style={{ gap: 0 }}>
            <h1 className="title">شعب مواد خطتك</h1>
            <span className="caption muted">{data.campuses[campus]} · {ar(data.termName)}</span>
            <button type="button" className="link caption muted" onClick={() => setCampus(null)}>غيّر المقر</button>
          </div>
          <label className="consent">
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
            <span>بس الشعب اللي فيها مقاعد</span>
          </label>

          <div className="stack">
            {courses.map((key) => {
              const sections = data.sections.filter((s) => s.c === key && s.g === campus && (!openOnly || s.seats > 0))
              const isOpen = open === key
              return (
                <section key={key} className="card card--flush" aria-label={courseName(key)}>
                  <button type="button" className="card__head course-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
                    <span className="row__main">
                      <span className="bold">{courseName(key)}</span>
                      <span className="caption muted">{courseCode(key)}</span>
                    </span>
                    <span className={sections.length ? 'row__end caption' : 'row__end caption warn'}>
                      {sections.length ? sectionsCount(sections.length) : 'ما لها شعب'}
                    </span>
                    <span className={isOpen ? 'chevron chevron--open' : 'chevron'} aria-hidden="true"><ChevronDownIcon /></span>
                  </button>
                  {isOpen && sections.map((s) => <SectionRow key={s.crn} section={s} showTimes />)}
                  {isOpen && sections.length === 0 && (
                    <p className="caption muted" style={{ padding: '0 var(--space-2) var(--space-2)' }}>ما فيه شعب لهالمادة في مقرك هالترم{openOnly ? ' فيها مقاعد' : ''}.</p>
                  )}
                </section>
              )
            })}
          </div>

          <p className="caption muted">المقاعد آخر تحديث: {formatDate(data.updatedAt)}. تأكد منها في الخدمات الذاتية وقت التسجيل.</p>
        </>
      )}
    </main>
  )
}
