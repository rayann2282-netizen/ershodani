// قرار ٢٧: نتأكد إن بيانات الخطة متماسكة. غلطة هنا تخرب الـ demo.
// (ومواد المستوى ٤ و٥ يراجعها الطالب مع شخص من القسم.)
import { describe, it, expect } from 'vitest'
import { COURSES } from './studyPlan.js'

const entries = Object.entries(COURSES)

describe('studyPlan.js', () => {
  it('every prerequisite is a course in the plan', () => {
    for (const [key, c] of entries) for (const p of c.prereqs) expect(COURSES[p], `${key} needs ${p}`).toBeDefined()
  })

  it('every prerequisite of a mandatory course comes from an earlier level', () => {
    for (const [key, c] of entries.filter(([, c]) => c.type === 'mandatory')) for (const p of c.prereqs) expect(COURSES[p].level, `${p} → ${key}`).toBeLessThan(c.level)
  })

  // اختياري التخصص (من جدول القسم): ٢٧ مادة، كل وحدة ٣ ساعات، ومتطلبها مادة إجبارية أو اختياري ثاني.
  it('has the 27 major electives, 3 hours each', () => {
    const electives = entries.filter(([, c]) => c.type === 'elective')
    expect(electives).toHaveLength(27)
    for (const [key, c] of electives) {
      expect(c.hours, key).toBe(3)
      expect(c.prereqs.length, key).toBeGreaterThan(0)
    }
    expect(COURSES['نال 1470'].prereqs).toEqual(['نال 1341']) // الحوسبة السحابية ← البنية التحتية
    expect(COURSES['نال 1486'].prereqs).toEqual(['نال 1350']) // إتقان البلوكتشين ← الفنتك (ملف القبول ١٤٤٨)
  })

  it('keys look like «نال 1200»', () => {
    for (const [key] of entries) expect(key).toMatch(/^[ء-ي]{2,5} \d{4}$/)
  })

  // مجموع ساعات المواد الإجبارية من ملف الخطة الرسمية (بدون المتطلبات الجامعية والحرة).
  it.each([
    [4, 16],
    [5, 14],
    [6, 13],
    [7, 9],
    [8, 8],
  ])('level %i has %i mandatory hours, like the official plan', (level, hours) => {
    const total = entries.filter(([, c]) => c.level === level && c.type === 'mandatory').reduce((s, [, c]) => s + c.hours, 0)
    expect(total).toBe(hours)
  })
})
