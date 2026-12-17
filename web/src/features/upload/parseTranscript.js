// قراءة «سجل الطالب الأكاديمي».
// الصفحة فيها جدولين جنب بعض (يمين ويسار)، كل جدول فيه فصول:
//   عنوان الفصل «الفصل الدراسي الثاني 1446 هـ …»
//   صفوف المواد: رمز المقرر (ملصوق: «نال1200») · الاسم · الوحدات · النقاط · التقدير
//   صف «التراكمي»: المسجلة · المجتازة · المكتسبة · النقاط · المعدل
//
// الساعات اللي داخلة في المعدل = النقاط ÷ المعدل. هي نفس الساعات المكتسبة عند أغلب الطلاب،
// بس الطالب المحوّل عنده ساعات معادلة من جامعة ثانية: تنحسب من ساعاته، وما تدخل في المعدل.

import { courseKey, displayName, splitGluedCode } from './normalize.js'
import { toRows, rowText } from './rows.js'
import { gradeStatus } from '../courses/plan.js'

const GRADES = ['أ+', 'أ', 'ب+', 'ب', 'ج+', 'ج', 'د+', 'د', 'ند', 'هـ', 'ه', 'ح', 'هد', 'ع', 'م', 'ل']
const normalizeGrade = (g) => (g === 'ه' ? 'هـ' : g)

// اسم المادة في صفها: أطول خانة فيها حروف عربية، وهي مو الرمز ولا التقدير.
function courseNameIn(row) {
  const name = row.cells
    .map((c) => c.text.trim())
    .filter((t) => /[ء-ي]{2}/.test(t) && !splitGluedCode(t) && !GRADES.includes(t.replace(/\s/g, '')))
    .sort((a, b) => b.length - a.length)[0]
  return name ? displayName(name.slice(0, 120)) : null
}

export function parseTranscript(pages) {
  // نقسم الصفحة نصين عند منتصفها تقريباً.
  const widths = pages.flatMap((p) => p.items.map((it) => it.x))
  const split = widths.length ? (Math.max(...widths) + Math.min(...widths)) / 2 : 0
  const rows = toRows(pages, { split })

  const entries = new Map() // آخر تقدير لكل مادة
  let best = null // أكبر صف «تراكمي» = آخر فصل
  const termByHalf = {}

  // نمشي من فوق لتحت، كل نص لحاله، عشان نعرف الفصل الحالي لكل صف.
  const ordered = [...rows].sort((a, b) => a.page - b.page || (a.half === b.half ? b.y - a.y : a.half === 'right' ? -1 : 1))

  for (const row of ordered) {
    const text = rowText(row)

    const term = text.match(/الفصل الدراسي\s+(\S+)\s+(\d{4})/)
    if (term) {
      termByHalf[row.half] = `الفصل ${term[1]} ${term[2]}`
      continue
    }

    if (text.includes('التراكمي')) {
      // الأرقام بترتيب الصف من اليمين: المسجلة · المجتازة · المكتسبة · النقاط · المعدل.
      const numbers = row.cells.map((c) => Number(c.text.replace('٫', '.').replace(',', '.'))).filter((n) => !Number.isNaN(n))
      const points = Math.max(...numbers)
      const pointsAt = numbers.indexOf(points)
      // المعدل آخر رقم. لو كان رقم صحيح (مثل ٣٫٠٠) لازم ما نخلطه بالساعات.
      const last = numbers[numbers.length - 1]
      const gpa = pointsAt < numbers.length - 1 && last <= 5 ? last : numbers.find((n) => n <= 5 && !Number.isInteger(n))
      // الساعات قبل النقاط. المكتسبة آخرها: المسجلة فيها ساعات المواد اللي رسب فيها.
      const hours = numbers.slice(0, pointsAt).filter((n) => Number.isInteger(n))
      if (gpa !== undefined && (!best || points > best.points)) best = { gpa, points, earned: hours.length ? hours[hours.length - 1] : 0 }
      continue
    }

    const code = row.cells.map((c) => splitGluedCode(c.text)).find(Boolean)
    if (!code) continue
    const grade = row.cells.map((c) => c.text.replace(/\s/g, '')).find((t) => GRADES.includes(t))
    // مادة بدون تقدير = يدرسها هالترم: الطالب ينزّل السجل والترم لسا شغال.
    // نعطيها «م» (مستمر)، عشان الخطة تعرف إنه بيخلصها وتبدأ من اللي بعدها.
    // نتأكد إنه صف مادة فعلًا (فيه عدد الوحدات)، مو سطر ثاني فيه رمز بالصدفة.
    const hasHours = row.cells.some((c) => /^[\d٠-٩]{1,2}$/.test(c.text.trim()))
    if (!grade && !hasHours) continue
    entries.set(courseKey(code.prefix, code.number), { grade: grade ? normalizeGrade(grade) : 'م', term: termByHalf[row.half] ?? null, name: courseNameIn(row) })
  }

  const transcript = [...entries].map(([course, e]) => ({ course, grade: e.grade, term: e.term, name: e.name }))
  return {
    transcript,
    summary: {
      cumulativeGpa: best ? Math.round(best.gpa * 100) / 100 : null,
      earnedHours: best ? best.earned : 0,
      gpaHours: best && best.gpa > 0 ? Math.round(best.points / best.gpa) : null,
      passedCount: transcript.filter((t) => gradeStatus(t.grade) === 'passed').length,
    },
  }
}
