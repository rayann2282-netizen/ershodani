import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { BackHeader, Steps } from '../../components/BackHeader.jsx'
import { CheckIcon } from '../../components/Icons.jsx'
import { useStudent } from './StudentContext.jsx'
import { currentTermOptions } from './plan.js'
import { courseHours, courseName } from '../../data/studyPlan.js'
import { ar, courseCode, coursesCount, hoursCount, hoursShort } from '../../lib/format.js'

// «وش تدرس هالترم؟»: الطالب ينزّل ملفاته والترم شغال، والملفات ما توضح وش يدرس الحين.
// فيحددها بنفسه، والخطة تحسب إنه بينجح فيها وتبدأ من الترم اللي بعده.
const MAX_CURRENT = 15 // نفس حد قاعدة البيانات (0006)

const SECTION_TITLE = {
  late: () => 'متأخرة عليك',
  level: (s) => `المستوى ${ar(s.level)}`,
  university: () => 'متطلبات جامعية إجبارية',
  group: (s) => s.name,
  other: () => 'مواد ثانية',
}

export default function CurrentTermScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { baseStudent, current, setCurrent } = useStudent()
  const { sections, detected } = currentTermOptions(baseStudent)

  // أول مرة: نحدد له اللي الملف قال إنه يدرسها. بعدها: اللي اختاره هو.
  const [picked, setPicked] = useState(current.length > 0 ? current : detected)
  const hours = picked.reduce((sum, key) => sum + courseHours(key), 0)
  const atMax = picked.length >= MAX_CURRENT

  function toggle(key) {
    if (picked.includes(key)) setPicked(picked.filter((k) => k !== key))
    else if (!atMax) setPicked([...picked, key])
  }

  function finish(list) {
    setCurrent(list)
    navigate(`/home${params.get('state') ? `?state=${params.get('state')}` : ''}`)
  }

  return (
    <main className="screen" style={{ gap: 'var(--space-2)' }}>
      <BackHeader to="/confirm">
        <Steps step={3} total={3} />
      </BackHeader>

      <div className="stack">
        <h1 className="title">وش تدرس هالترم؟</h1>
        <p className="muted">حدد المواد اللي مسجلها الحين، عشان نرتب لك الترم اللي بعده. بنحسب إنك بتنجح فيها.</p>
        <div className="caption" role="status">
          {picked.length > 0 ? `${coursesCount(picked.length)} · ${hoursCount(hours)}` : 'ما حددت شي للحين'}
          {atMax && ' · وصلت الحد'}
        </div>
      </div>

      <div className="stack grow">
        {sections.map((s) => (
          <section key={`${s.kind}-${s.level ?? s.name ?? ''}`} className="card card--flush" style={{ paddingBlockEnd: 'var(--space-1)' }} aria-label={SECTION_TITLE[s.kind](s)}>
            <div className="card__head">
              <span className="bold">{SECTION_TITLE[s.kind](s)}</span>
            </div>
            {s.keys.map((key) => {
              const on = picked.includes(key)
              return (
                <button key={key} type="button" className="option" aria-pressed={on} disabled={!on && atMax} onClick={() => toggle(key)}>
                  <span className={on ? 'radio radio--on' : 'radio'}>{on && <CheckIcon size={14} width={3.5} />}</span>
                  <span className="row__main">
                    <span className={on ? 'semibold' : undefined}>{courseName(key)}</span>
                    <span className="caption muted">{courseCode(key)}</span>
                  </span>
                  <span className="option__end">{hoursShort(courseHours(key))}</span>
                </button>
              )
            })}
          </section>
        ))}
      </div>

      <div className="footer">
        {picked.length > 0 ? (
          <button type="button" className="btn btn--primary" onClick={() => finish(picked)}>
            كمّل · أدرس {coursesCount(picked.length)}
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => finish([])}>
            ما أدرس شي هالترم
          </button>
        )}
      </div>
    </main>
  )
}
