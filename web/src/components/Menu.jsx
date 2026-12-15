import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CloseIcon, MenuIcon } from './Icons.jsx'
import { useStudent } from '../features/courses/StudentContext.jsx'
import { CONTACT_WHATSAPP_URL } from '../lib/links.js'

// كل صفحات الموقع في مكان واحد. اللي تحتاج ملفاته (needsRecord) ما تطلع لين يرفعها.
const PAGES = [
  { to: '/home', label: 'الرئيسية', icon: '🏠', needsRecord: true },
  { to: '/plan', label: 'خطتك للترم الجاي', icon: '📋', needsRecord: true },
  { to: '/confirm', label: 'تأكيد موادك', icon: '✅', needsRecord: true },
  { to: '/electives', label: 'أضف مادة', icon: '➕', needsRecord: true },
  { to: '/schedule', label: 'رتّب جدولك', icon: '📅', needsRecord: true },
  { to: '/schedule/free', label: 'رتّب جدولك بدون ملفات', icon: '🗓️', withoutRecord: true },
  { to: '/sections', label: 'الشعب المتوفرة', icon: '🗂️', needsRecord: true },
  { to: '/gpa', label: 'المعدل اللي تحتاجه', icon: '🎯', needsRecord: true },
  { to: '/upload', label: 'ارفع ملفاتك من جديد', icon: '📄' },
  { to: '/privacy', label: 'خصوصيتك', icon: '🔒' },
]

// زر ☰ في الزاوية، وقائمة تطلع من الجنب.
export function MenuButton() {
  const { hasRecord, eraseEverything } = useStudent()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false) // «متأكد؟» قبل ما نمسح

  // Escape يسكّرها، مثل أي نافذة.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const pages = PAGES.filter((p) => (hasRecord ? !p.withoutRecord : !p.needsRecord))

  function close() {
    setOpen(false)
    setConfirmErase(false)
  }

  function handleErase() {
    close()
    eraseEverything()
    navigate('/welcome', { replace: true })
  }

  return (
    <>
      <button type="button" className="icon-btn" aria-label="القائمة" aria-expanded={open} onClick={() => setOpen(true)} data-no-capture>
        <MenuIcon />
      </button>

      {open && (
        <div className="scrim scrim--side" onClick={close}>
          <nav className="drawer" aria-label="صفحات الموقع" onClick={(e) => e.stopPropagation()}>
            <div className="drawer__top">
              <span className="title">وين تبي تروح؟</span>
              <button type="button" className="icon-btn" aria-label="سكّر القائمة" onClick={close} autoFocus>
                <CloseIcon />
              </button>
            </div>

            {pages.map((p) => (
              <Link key={p.to} to={p.to} className="drawer__link" aria-current={pathname === p.to || pathname.startsWith(`${p.to}/`) ? 'page' : undefined} onClick={() => setOpen(false)}>
                <span aria-hidden="true">{p.icon}</span>
                {p.label}
              </Link>
            ))}

            {/* برا الموقع: يفتح الواتس في نافذة جديدة. */}
            <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="drawer__link" onClick={close}>
              <span aria-hidden="true">💬</span>
              شكوى أو ملاحظة؟ واتساب
            </a>

            {/* كل شي محفوظ في جهازه بس. هنا يمسحه (مثلاً لو الجوال مو له). */}
            {confirmErase ? (
              <div className="card drawer__erase" role="alert">
                <span className="bold">متأكد؟</span>
                <span className="caption muted">بتنمسح خطتك وموادك واختياراتك من هالجهاز، وترجع ترفع ملفاتك من جديد.</span>
                <button type="button" className="btn btn--secondary" onClick={handleErase}>إيه، امسحها</button>
                <button type="button" className="link muted" onClick={() => setConfirmErase(false)}>لا، خلها</button>
              </div>
            ) : (
              <button type="button" className="link muted drawer__signout" onClick={() => setConfirmErase(true)}>امسح بياناتي من هالجهاز</button>
            )}
          </nav>
        </div>
      )}
    </>
  )
}
