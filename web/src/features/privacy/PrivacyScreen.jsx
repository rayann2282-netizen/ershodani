import { useLocation, useNavigate } from 'react-router'
import { BackIcon } from '../../components/Icons.jsx'
import { LogoTile } from '../../components/Logo.jsx'
import { MenuButton } from '../../components/Menu.jsx'

// صفحة الخصوصية: وش نقرأ، وش نحفظ، ووش ما نحفظ أبدًا.
const SECTIONS = [
  {
    title: 'ملفاتك ما تطلع من جوالك',
    body: 'نقرأ كشف المقررات المتبقية والسجل الأكاديمي داخل متصفحك. الملف نفسه ما ينرفع لأي مكان، ولا نحفظه.',
  },
  {
    title: 'كل شي محفوظ في جوالك بس',
    body: 'ما فيه حساب ولا قاعدة بيانات. قائمة موادك وتقديراتها، ومستواك، ومعدلك، واختياراتك تنحفظ في متصفحك على هالجهاز، وما تطلع منه لأي مكان.',
  },
  {
    title: 'وش ما نحفظ أبدًا',
    body: 'ملفات الـ PDF، واسمك الكامل، ورقمك الجامعي، وسنة ميلادك.',
  },
  {
    title: 'عدّاد الزوار',
    body: 'نعدّ الزيارات والصفحات اللي انفتحت (عن طريق Vercel Analytics) عشان نعرف كم واحد استفاد. ما فيه كوكيز، وما نعرف مين أنت، ولا نشوف موادك.',
  },
  {
    title: 'تبي تمسحها؟',
    body: 'من القائمة ☰ اضغط «امسح بياناتي من هالجهاز». ولو مسحت بيانات المتصفح أو فتحت من جهاز ثاني، ارفع ملفاتك من جديد وتاخذ دقيقة.',
  },
]

export default function PrivacyScreen() {
  const navigate = useNavigate()
  // يرجع للصفحة اللي جاء منها، ولو فتح الرابط مباشرة يروح للرئيسية.
  // location.key = 'default' يعني أول صفحة فتحها في الموقع (ما فيه صفحة قبلها عندنا).
  const location = useLocation()
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/home'))

  return (
    <main className="screen">
      <header className="header">
        <button type="button" className="icon-btn" aria-label="رجوع" onClick={goBack}>
          <BackIcon />
        </button>
        <span className="muted">رجوع</span>
        <div className="header__end">
          <LogoTile alone />
          <MenuButton />
        </div>
      </header>

      <div className="stack">
        <h1 className="display">خصوصيتك</h1>
        <p className="muted">باختصار: كل شي يبقى في جوالك، وما يوصلنا منه شي.</p>
      </div>

      <div className="stack stack--2 grow">
        <PrivacySections />
      </div>

      <div className="footer">
        <button type="button" className="btn btn--secondary" onClick={goBack}>ارجع للموقع</button>
      </div>
    </main>
  )
}

function PrivacySections() {
  return SECTIONS.map((s) => (
    <section key={s.title} className="card">
      <h2 className="bold">{s.title}</h2>
      <p className="caption muted">{s.body}</p>
    </section>
  ))
}
