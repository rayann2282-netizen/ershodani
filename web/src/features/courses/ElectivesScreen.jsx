import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { BackHeader } from '../../components/BackHeader.jsx'
import { CheckIcon } from '../../components/Icons.jsx'
import { useStudent } from './StudentContext.jsx'
import { buildPlan, openGroups, otherPlanCourses, unmetPrereqs } from './plan.js'
import { courseHours, courseName, MAX_HOURS, UNIVERSITY_COURSE_HOURS } from '../../data/studyPlan.js'
import { ar, courseCode, coursesCount, hoursCount } from '../../lib/format.js'

// الحالات: ?state=full (وصل الحد) | empty (كمّل كل الأقسام)
const FULL_PICKS = ['ذاع 1001', 'دار 1001']

export default function ElectivesScreen() {
  const [params] = useSearchParams()
  const state = params.get('state')
  const navigate = useNavigate()
  const { student, chosenElectives, setChosenElectives, maxHours, removed } = useStudent()

  // الساعات المتاحة = حد الجامعة (١٩) ناقص الخطة بدون اللي أضافه. الحمل يحدد بس المواد التلقائية.
  const basePlan = buildPlan({ student, maxHours, deferred: removed })
  const cap = basePlan.remainingHours
  // «مواد ثانية من خطتك»: مواد إجبارية متاحة ما دخلت عشان الحمل. قسم بلا عدد محدد.
  const others = otherPlanCourses({ student, plan: basePlan, deferred: removed })
  const ownGroup = others.length ? [{ name: 'مواد ثانية من خطتك', options: others, required: others.length, remaining: others.length, own: true }] : []
  const groups = state === 'empty' ? [] : [...ownGroup, ...openGroups(student.groups)]
  const doneGroups = student.groups.filter((g) => g.passed >= g.required).map((g) => ar(g.name))
  const [picked, setPicked] = useState(state === 'full' ? FULL_PICKS : chosenElectives)
  // كل مادة بساعاتها: المتطلبات الجامعية ٢، واختياري التخصص ٣.
  const usedHours = picked.reduce((sum, k) => sum + courseHours(k), 0)
  const atCap = usedHours + UNIVERSITY_COURSE_HOURS > cap // ما تدخل ولا أصغر مادة
  const fits = (key) => usedHours + courseHours(key) <= cap
  // اختياري التخصص له متطلبات سابقة. المقفل يطلع آخر القسم، ومعه وش ناقصه.
  const missing = (key) => unmetPrereqs(key, student)

  function toggle(key, group) {
    if (picked.includes(key)) return setPicked(picked.filter((k) => k !== key))
    const inGroup = picked.filter((k) => group.options.includes(k)).length
    if (inGroup >= group.remaining || !fits(key) || missing(key).length) return // القسم مكتمل، أو ما تكفي الساعات، أو مقفلة
    setPicked([...picked, key])
  }

  function confirm() {
    setChosenElectives(picked)
    navigate('/plan')
  }

  if (groups.length === 0) {
    return (
      <main className="screen">
        <BackHeader to="/plan" label="رجوع لخطتك"><span className="muted">خطتك</span></BackHeader>
        <div className="stack stack--2 grow" style={{ justifyContent: 'center' }}>
          <h1 className="display">ما باقي شي تضيفه</h1>
          <p className="muted">كمّلت متطلباتك، ومواد خطتك المتاحة كلها في خطتك. خطتك تبقى {hoursCount(basePlan.totalHours)}، وهذا تحت الحد وما يأخرك عن التخرج.</p>
        </div>
        <Link to="/plan" className="btn btn--primary">ارجع لخطتي</Link>
      </main>
    )
  }

  return (
    <main className="screen" style={{ gap: 'var(--space-2)' }}>
      <BackHeader to="/plan" label="رجوع لخطتك"><span className="muted">خطتك</span></BackHeader>

      <div className="stack">
        <h1 className="title">أضف مادة</h1>
        <div className="hero-number" style={{ gap: 'var(--space-1)' }}>
          <span className="display">{ar(usedHours)}</span>
          <span className="title title--light muted">من {ar(cap)} ساعات</span>
        </div>
        <div className="caption" role="status" style={{ color: atCap && picked.length ? 'var(--color-text)' : 'var(--color-text-2)' }}>
          {atCap && picked.length ? `وصلت حد الـ ${ar(MAX_HOURS)} ساعة. تبي مادة ثانية؟ شيل اختيار من فوق أول.` : `تقدر تضيف فوق الحمل لين ${ar(MAX_HOURS)} ساعة`}
        </div>
      </div>

      <div className="stack grow">
        {groups.map((g) => {
          const inGroup = picked.filter((k) => g.options.includes(k)).length
          const groupDone = inGroup >= g.remaining
          return (
            <section key={g.name} className="card card--flush" style={{ paddingBlockEnd: 'var(--space-1)' }} aria-label={g.name}>
              <div className="card__head">
                <span className="bold">{ar(g.name)}</span>
                <span className="row__end caption">{g.own ? 'متطلباتها خالصة' : groupDone ? 'كمّلته' : `باقي ${ar(g.remaining - inGroup)} من ${ar(g.required)}`}</span>
              </div>
              {[...g.options].sort((a, b) => Math.sign(missing(a).length) - Math.sign(missing(b).length)).map((key) => {
                const on = picked.includes(key)
                const needs = missing(key)
                const disabled = !on && (groupDone || !fits(key) || needs.length > 0)
                return (
                  <button key={key} type="button" className="option" aria-pressed={on} disabled={disabled} onClick={() => toggle(key, g)}>
                    <span className={on ? 'radio radio--on' : 'radio'}>{on && <CheckIcon size={14} width={3.5} />}</span>
                    <span className="row__main">
                      <span className={on ? 'semibold' : undefined} style={on ? { color: 'var(--color-text)' } : undefined}>{courseName(key)}</span>
                      {needs.length > 0 && <span className="caption muted">تحتاج قبلها {needs.map((k) => `«${courseName(k)}»`).join(' و')}</span>}
                    </span>
                    <span className="option__end">{courseCode(key)}</span>
                  </button>
                )
              })}
            </section>
          )
        })}
        {doneGroups.length > 0 && <div className="caption muted">كمّلت: {doneGroups.join(' · ')}</div>}
      </div>

      <button type="button" className="btn btn--primary" disabled={picked.length === 0} onClick={confirm}>
        {picked.length === 0 ? 'اختر مادة وحدة على الأقل' : `ضيف ${coursesCount(picked.length)} لخطتي`}
      </button>
    </main>
  )
}
