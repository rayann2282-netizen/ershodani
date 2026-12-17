import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { LogoLockup } from '../../components/Logo.jsx'
import { MenuButton } from '../../components/Menu.jsx'
import { CloseIcon, LockIcon } from '../../components/Icons.jsx'
import { useStudent } from '../courses/StudentContext.jsx'
import { dropImpact, progressSummary } from '../courses/plan.js'
import { MIN_HOURS, courseHours, courseName } from '../../data/studyPlan.js'
import { ar, courseCode, coursesCount, hoursCount, hoursShort } from '../../lib/format.js'

// الصفحة الرئيسية: نسبة إنجازه، والمواد اللي يدرسها هالترم (يقدر يجرب «لو حذفتها»)،
// وتحتها قوائم: الخطة، رتّب جدولك، الشعب المتوفرة، المعدل.
const ACTIONS = [
  { to: '/plan', icon: '📋', title: 'خطتك للترم الجاي', note: 'نختار لك المواد بالترتيب: المتأخرة، بعدها مستواك' },
  { to: '/schedule', icon: '📅', title: 'رتّب جدولك', note: 'كل الجداول اللي ما فيها تعارض من شعب مقرك' },
  { to: '/sections', icon: '🗂️', title: 'الشعب المتوفرة', note: 'شعب كل مادة: أوقاتها ومحاضرها ومقاعدها' },
  { to: '/gpa', icon: '🎯', title: 'المعدل اللي تحتاجه', note: 'كم لازم تجيب هالترم عشان توصل هدفك' },
]

export default function HomeScreen() {
  const ctx = useStudent()
  const { search } = useLocation() // نحافظ على ?state= لصفحات التجربة
  const { student, baseStudent, current, dropping, setDropping } = ctx
  const progress = progressSummary(student)
  const [asking, setAsking] = useState(null) // المادة اللي ضغط ✕ عندها

  return (
    <main className="screen" style={{ gap: 'var(--space-3)' }}>
      <header className="header">
        <LogoLockup />
        <div className="header__end">
          <MenuButton />
        </div>
      </header>

      <section className="stack" aria-label="نسبة إنجازك">
        <div className="muted" style={{ fontWeight: 500 }}>نسبة إنجازك</div>
        <div className="hero-number">
          <span className="display">{ar(progress.percent)}٪</span>
          <span className="title title--light muted">من خطتك</span>
        </div>
        <div className="progress progress--big" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress__fill progress__fill--later" style={{ width: `${progress.afterThisTerm}%` }}>
            <div className="progress__fill progress__fill--done" style={{ width: `${progress.afterThisTerm ? (progress.percent / progress.afterThisTerm) * 100 : 0}%` }} />
          </div>
        </div>
        <span className="caption muted">
          خلّصت {hoursCount(progress.earned)} من تقريبًا {ar(progress.total)}
          {progress.afterThisTerm > progress.percent && ` · لو نجحت في مواد هالترم توصل ${ar(progress.afterThisTerm)}٪`}
        </span>
      </section>

      <section className="card card--flush" aria-label="تدرس هالترم">
        <div className="card__head">
          <span className="bold">تدرس هالترم</span>
          <Link to={`/current${search}`} className="row__end link caption semibold">{current.length ? 'عدّلها' : 'حددها'}</Link>
        </div>
        {current.length === 0 && <p className="caption muted" style={{ padding: '0 var(--space-2) var(--space-2)' }}>ما حددت مواد هالترم. حددها عشان نرتب لك الترم اللي بعده صح.</p>}
        {current.map((key) => {
          const isDropping = dropping.includes(key)
          return (
            <div key={key} className="row row--pad row--inset">
              <span className="row__main">
                <span className={isDropping ? 'muted strike' : undefined}>{courseName(key)}</span>
                <span className="caption muted">
                  {courseCode(key)} · {hoursShort(courseHours(key))}
                  {isDropping && <span className="warn semibold"> · بتحذفها</span>}
                </span>
              </span>
              {isDropping ? (
                <button type="button" className="link caption" onClick={() => setDropping(dropping.filter((k) => k !== key))}>تراجع</button>
              ) : (
                <button type="button" className="remove-btn" aria-label={`لو حذفت ${courseName(key)}، وش يصير؟`} onClick={() => setAsking(key)}>
                  <CloseIcon />
                </button>
              )}
            </div>
          )
        })}
      </section>

      <nav className="stack" aria-label="وش تبي تسوي؟">
        <span className="section-label">وش تبي تسوي؟</span>
        {ACTIONS.map((a) => (
          <Link key={a.to} to={`${a.to}${search}`} className="action">
            <span className="action__icon" aria-hidden="true">{a.icon}</span>
            <span className="row__main">
              <span className="semibold">{a.title}</span>
              <span className="caption muted">{a.note}</span>
            </span>
            <span className="muted" aria-hidden="true">‹</span>
          </Link>
        ))}
      </nav>

      {asking && (
        <DropSheet
          courseKey={asking}
          impact={dropImpact({ student: baseStudent, current, dropping, key: asking, chosenElectives: ctx.chosenElectives, deferred: ctx.removed, maxHours: ctx.maxHours })}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setDropping([...dropping, asking])
            setAsking(null)
          }}
        />
      )}
    </main>
  )
}

// «متأكد تحذف X؟»: وش المادة اللي بعدها وما بيقدر ينزلها، ووش بيتغير في خطة الترم الجاي.
// الزر الأساسي «لا، خلّها» لأنه الأأمن.
const SHOW_LOCKS = 5
function DropSheet({ courseKey, impact, onCancel, onConfirm }) {
  const name = courseName(courseKey)
  // «أ» / «أ» و«ب» / «أ»، «ب» و«ج»
  const names = (keys) => {
    const list = keys.map((k) => `«${courseName(k)}»`)
    return list.length < 2 ? list.join('') : `${list.slice(0, -1).join('، ')} و${list.at(-1)}`
  }
  const later = impact.chain.filter((k) => !impact.direct.includes(k))
  return (
    <div className="scrim" onClick={onCancel}>
      <section role="alertdialog" aria-modal="true" aria-label={`لو حذفت ${name}`} className="sheet sheet--tall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__handle" />
        <h2 className="title">متأكد تحذف «{name}»؟</h2>

        <div className="stack stack--2 sheet__scroll">
          {/* الجامعة ما تسمح بالانسحاب لو بتنزل ساعاته تحت ١٢. نحسبها من المواد اللي حددها. */}
          {impact.underMin && (
            <p className="warn semibold">
              ترا بتصير ساعاتك هالترم {hoursCount(impact.hoursLeft)} بس. الجامعة ما تسمح بالانسحاب من مادة لو بتنزل تحت {ar(MIN_HOURS)} ساعة.
            </p>
          )}
          {impact.delays ? (
            <>
              <p className="warn">
                ترا لو حذفتها، ما تقدر تنزل {names(impact.direct)} الترم الجاي، وممكن تتأخر عن التخرج.
              </p>
              {later.length > 0 && (
                <div className="inset">
                  <div className="caption muted" style={{ padding: 'var(--space-1) var(--space-2) 0' }}>وبعدها تنقفل عليك بعد:</div>
                  {later.slice(0, SHOW_LOCKS).map((k, i, shown) => (
                    <div key={k} className="row" style={{ paddingInline: 'var(--space-2)', borderBlockEnd: i === shown.length - 1 ? 0 : undefined }}>
                      <LockIcon />
                      <span>{courseName(k)}</span>
                      <span className="row__end caption muted">{courseCode(k)}</span>
                    </div>
                  ))}
                  {later.length > SHOW_LOCKS && <div className="caption muted" style={{ padding: 'var(--space-1) var(--space-2)' }}>وغيرها {coursesCount(later.length - SHOW_LOCKS)}</div>}
                </div>
              )}
            </>
          ) : (
            <p className="soft">حذفها ما يقفل عليك ولا مادة، فما يأخرك. بس لازم تسجّلها الترم الجاي.</p>
          )}

          <p className="soft caption">
            خطتك للترم الجاي: نحط «{name}» أول شي عشان تعوّضها
            {impact.lost.length > 0 && `، وتروح منها ${names(impact.lost)}`}
            {impact.added.length > 0 && `، ونحط لك بدالها ${names(impact.added)}`}.
          </p>
        </div>

        <div className="stack">
          <button type="button" className="btn btn--primary" onClick={onCancel} autoFocus>لا، خلّها</button>
          <button type="button" className="btn btn--secondary warn" onClick={onConfirm}>إيه، بحذفها</button>
        </div>
      </section>
    </div>
  )
}
