import { CONTACT_WHATSAPP_URL } from '../lib/links.js'

// سطر صغير آخر كل صفحة: مين سوّى الموقع، ورابط حسابه في LinkedIn، ورابط الشكاوي في الواتس.
const LINKEDIN = 'https://www.linkedin.com/in/rayan-alqahtani-2532a635a'

export function Credit() {
  return (
    <footer className="credit caption muted">
      مؤسس الموقع: ريان القحطاني ·{' '}
      <a href={LINKEDIN} target="_blank" rel="noopener noreferrer">
        <bdi dir="ltr">LinkedIn</bdi>
      </a>
      <br />
      شكوى أو ملاحظة؟{' '}
      <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
        كلمنا واتساب 💬
      </a>
    </footer>
  )
}
