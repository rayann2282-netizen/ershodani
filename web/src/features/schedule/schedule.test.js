import { describe, it, expect } from 'vitest'
import { meetingsText } from './sectionsShared.jsx'
import { buildSchedules, clashWith, examClashes, examClashWith, examsConflict, fillSchedule, formatTime, PRAYER_BREAKS, meetingsOf, passesFilters, scoreSchedule, searchCourses, sectionsConflict, sectionsText, toMinutes } from './schedule.js'

// شعب مخترعة بنفس شكل الملف. الأيام: ٠ الأحد … ٤ الخميس.
const sec = (c, s, m, extra = {}) => ({ c, crn: `${c}-${s}`, s, g: 'm', seats: 5, max: 30, t: null, m, ...extra })
const A1 = sec('A', '1', [[[0, 2], '0800', '0915']]) // أحد وثلاثاء ٨:٠٠–٩:١٥
const A2 = sec('A', '2', [[[1, 3], '1000', '1115']]) // اثنين وأربعاء ١٠:٠٠–١١:١٥
const B1 = sec('B', '1', [[[0], '0900', '1015']]) //    أحد ٩:٠٠–١٠:١٥ (يتعارض مع A1)
const B2 = sec('B', '2', [[[2], '1300', '1415']]) //    ثلاثاء ١:٠٠–٢:١٥
const ONLINE = sec('C', '1', [[[1], '1900', '1950', 1], [[4], '0800', '0900', 0]]) // اثنين عن بعد، وخميس حضوري

describe('meetings and conflicts', () => {
  it('reads times as minutes and spreads days', () => {
    expect(toMinutes('0825')).toBe(505)
    expect(meetingsOf(A1)).toEqual([
      { day: 0, start: 480, end: 555, online: false },
      { day: 2, start: 480, end: 555, online: false },
    ])
  })

  it('knows online lectures from the flag, not the time', () => {
    expect(meetingsOf(ONLINE).map((m) => m.online)).toEqual([true, false])
  })

  it('finds a clash on the same day and overlapping times only', () => {
    expect(sectionsConflict(A1, B1)).toBe(true)
    expect(sectionsConflict(A1, B2)).toBe(false) // نفس اليوم (ثلاثاء)، أوقات مختلفة
    expect(sectionsConflict(A2, B1)).toBe(false) // أيام مختلفة
    expect(sectionsConflict(sec('X', '1', [[[0], '0800', '0900']]), sec('Y', '1', [[[0], '0900', '1000']]))).toBe(false) // وحدة تخلص والثانية تبدأ
  })
})

describe('final exams', () => {
  it('finds two exams on the same day at overlapping times', () => {
    const a = sec('A', '1', [], { x: { date: '2027-01-03', b: '1000', e: '1200' } })
    const b = sec('B', '1', [], { x: { date: '2027-01-03', b: '1100', e: '1300' } })
    const c = sec('C', '1', [], { x: { date: '2027-01-04', b: '1000', e: '1200' } })
    expect(examClashes([a, b, c])).toEqual([['A', 'B']])
    expect(examClashes([a, c, sec('D', '1', [])])).toEqual([])
  })

  // اختبار نهائي بنفس الوقت = ما تنفع مع بعض، حتى لو المحاضرات ما تتعارض.
  const X = (date, b, e) => ({ x: { date, b, e } })
  const EA1 = sec('A', '1', [[[0], '0800', '0900']], X('2027-06-08', '1000', '1200'))
  const EA2 = sec('A', '2', [[[1], '0800', '0900']], X('2027-06-09', '1000', '1200'))
  const EB1 = sec('B', '1', [[[2], '0800', '0900']], X('2027-06-08', '1100', '1300')) // اختبارها مع EA1

  it('knows two sections whose finals overlap, and ignores sections with no exam date', () => {
    expect(examsConflict(EA1, EB1)).toBe(true)
    expect(examsConflict(EA2, EB1)).toBe(false) // يوم ثاني
    expect(examsConflict(EA1, sec('B', '2', []))).toBe(false)
  })

  it('never builds a schedule with two finals at the same time', () => {
    const r = buildSchedules({ courses: ['A', 'B'], sections: [EA1, EA2, EB1], campus: 'm' })
    expect(r.schedules.map((o) => o.sections.map((s) => s.crn).sort())).toEqual([['A-2', 'B-1']])
  })

  it('names the two courses whose finals always clash', () => {
    const r = buildSchedules({ courses: ['A', 'B'], sections: [EA1, EB1], campus: 'm' })
    expect(r.total).toBe(0)
    expect(r.examClash).toEqual([['A', 'B']])
    expect(r.alwaysClash).toEqual([]) // المحاضرات ما تتعارض
  })

  it('fills around the picks without an exam clash, and says which exam a section clashes with', () => {
    expect(examClashWith(EB1, [EA1])).toBe('A')
    expect(examClashWith(EB1, [EA2])).toBeNull()
    expect(fillSchedule({ picked: [EA1], courses: ['A', 'B'], sections: [EA1, EA2, EB1], campus: 'm' }).picks).toBeNull()
    expect(fillSchedule({ picked: [EA2], courses: ['A', 'B'], sections: [EA1, EA2, EB1], campus: 'm' }).picks.map((s) => s.crn)).toEqual(['A-2', 'B-1'])
  })
})

describe('filters', () => {
  it('drops sections on a day off, or too early, or too late', () => {
    expect(passesFilters(A1, { daysOff: [0] })).toBe(false)
    expect(passesFilters(A1, { earliest: 9 * 60 })).toBe(false)
    expect(passesFilters(B2, { latest: 14 * 60 })).toBe(false)
    expect(passesFilters(A2, { daysOff: [0], earliest: 9 * 60, latest: 12 * 60 })).toBe(true)
  })

  it('ignores online lectures for days off and times', () => {
    expect(passesFilters(ONLINE, { daysOff: [1], latest: 12 * 60 })).toBe(true)
  })

  it('drops full sections when asked', () => {
    expect(passesFilters(sec('A', '9', [], { seats: 0 }), { openOnly: true })).toBe(false)
  })
})

describe('buildSchedules', () => {
  const sections = [A1, A2, B1, B2, ONLINE, sec('A', '3', [[[0], '0800', '0900']], { g: 'f' })]

  it('returns only clash-free schedules, one section per course', () => {
    const { schedules, total } = buildSchedules({ courses: ['A', 'B'], sections, campus: 'm' })
    expect(total).toBe(3) // A1+B2, A2+B1, A2+B2
    for (const s of schedules) {
      expect(s.sections.map((x) => x.c).sort()).toEqual(['A', 'B'])
      expect(sectionsConflict(s.sections[0], s.sections[1])).toBe(false)
    }
  })

  it('puts the schedule with the fewest days first', () => {
    const { schedules } = buildSchedules({ courses: ['A', 'B'], sections, campus: 'm' })
    expect(schedules[0].days).toEqual([0, 2]) // A1+B2: أحد وثلاثاء بس
  })

  it('uses the student’s campus only', () => {
    const { schedules } = buildSchedules({ courses: ['A'], sections, campus: 'f' })
    expect(schedules.map((s) => s.sections[0].s)).toEqual(['3'])
  })

  it('skips sections with no time when the course has timed ones', () => {
    const noTime = sec('A', '0', [])
    const { schedules } = buildSchedules({ courses: ['A'], sections: [noTime, A1], campus: 'm' })
    expect(schedules.map((s) => s.sections[0].s)).toEqual(['1'])
    expect(buildSchedules({ courses: ['A'], sections: [noTime], campus: 'm' }).total).toBe(1) // ما فيه غيرها
  })

  it('reports courses with no sections, and courses the filters block', () => {
    expect(buildSchedules({ courses: ['A', 'Z'], sections, campus: 'm' }).missing).toEqual(['Z'])
    const result = buildSchedules({ courses: ['A', 'B'], sections, campus: 'm', filters: { daysOff: [0, 2] } })
    expect(result.blocked).toEqual(['B']) // B1 أحد، B2 ثلاثاء
    expect(result.schedules).toEqual([])
  })

  it('names the two courses whose sections always clash', () => {
    const B3 = sec('B', '3', [[[0, 2], '0830', '0900']]) // يتعارض مع A1
    const result = buildSchedules({ courses: ['A', 'B'], sections: [A1, B3], campus: 'm' })
    expect(result.total).toBe(0)
    expect(result.alwaysClash).toEqual([['A', 'B']])
    expect(buildSchedules({ courses: ['A', 'B'], sections, campus: 'm' }).alwaysClash).toEqual([])
  })

  it('lists the courses whose removal gives schedules', () => {
    const P1 = sec('P', '1', [[[0], '0800', '0900']])
    const P2 = sec('P', '2', [[[1], '0800', '0900']])
    const Q1 = sec('Q', '1', [[[0], '0800', '0900']])
    const Q2 = sec('Q', '2', [[[1], '0800', '0900']])
    const R1 = sec('R', '1', [[[0], '0800', '0900']])
    const R2 = sec('R', '2', [[[1], '0800', '0900']])
    // ٣ مواد، كل وحدة لها خيارين بنفس الوقتين: أي مادتين يمشون، الثلاث لا. وما فيه زوج «دايمًا يتعارض».
    const r = buildSchedules({ courses: ['P', 'Q', 'R'], sections: [P1, P2, Q1, Q2, R1, R2], campus: 'm' })
    expect(r.total).toBe(0)
    expect(r.alwaysClash).toEqual([])
    expect(r.dropToFit).toEqual(['P', 'Q', 'R'])
  })

  it('finds the best schedule even when there are thousands of others', () => {
    // ٤ مواد × ١٠ شعب = ١٠٠٠٠ جدول. الأحسن (يوم واحد) هو آخر تركيبة: كل مادة شعبتها الأخيرة يوم الأحد،
    // وباقي الشعب ٤ أيام.
    // قبل كنا نوقف عند أول ٥٠٠٠ جدول، فما نلقاه.
    const many = []
    for (const [k, course] of ['أ 1', 'ب 2', 'ج 3', 'د 4'].entries()) {
      const hour = String(8 + 2 * k).padStart(2, '0')
      for (let i = 0; i < 10; i++) many.push({ c: course, crn: `${k}-${i}`, s: String(i), g: 'm', m: [[i === 9 ? [0] : [1, 2, 3, 4], `${hour}00`, `${hour}50`, 0]] })
    }
    const best = buildSchedules({ courses: ['أ 1', 'ب 2', 'ج 3', 'د 4'], sections: many, campus: 'm', limit: 1 }).schedules[0]
    expect(best.days).toEqual([0])
    expect(best.sections.map((s) => s.s)).toEqual(['9', '9', '9', '9'])
  })

  it('stays fast with many sections', () => {
    const many = []
    for (const c of ['A', 'B', 'C', 'D', 'E', 'F']) for (let i = 0; i < 12; i++) many.push(sec(c, String(i), [[[i % 5], String(800 + i * 100).padStart(4, '0'), String(850 + i * 100).padStart(4, '0')]]))
    const started = Date.now()
    const { schedules, capped } = buildSchedules({ courses: ['A', 'B', 'C', 'D', 'E', 'F'], sections: many, campus: 'm' })
    expect(Date.now() - started).toBeLessThan(2000)
    expect(schedules.length).toBe(200)
    expect(capped).toBe(true)
  })
})

describe('scoreSchedule and formatTime', () => {
  it('counts campus days and idle minutes between lectures', () => {
    const score = scoreSchedule([A1, B2])
    expect(score.days).toEqual([0, 2])
    expect(score.gaps).toBe(225) // ثلاثاء: ٩:١٥ ← ١:٠٠
  })

  it('writes times the Saudi way', () => {
    expect(formatTime(505)).toBe('٨:٢٥ ص')
    expect(formatTime(13 * 60 + 5)).toBe('١:٠٥ م')
    expect(formatTime(12 * 60)).toBe('١٢:٠٠ م')
  })
})

describe('meetingsText', () => {
  it('joins back-to-back periods and days with the same time', () => {
    const s = sec('A', '1', [[[2, 4], '0825', '0915', 0], [[2, 4], '0920', '1010', 0], [[0], '0920', '1010', 0]])
    expect(meetingsText(s)).toBe('الأحد ٩:٢٠ ص–١٠:١٠ ص · الثلاثاء والخميس ٨:٢٥ ص–١٠:١٠ ص')
  })
})

describe('picking sections by hand', () => {
  it('says which picked course a section clashes with', () => {
    expect(clashWith(B1, [A1])).toBe('A')
    expect(clashWith(B2, [A1])).toBeNull()
    expect(clashWith(A2, [A1])).toBeNull() // نفس المادة: بدّل شعبة، مو تعارض
  })

  it('fills the other courses around the sections the student picked', () => {
    const { picks } = fillSchedule({ picked: [A2], courses: ['A', 'B'], sections: [A1, A2, B1, B2], campus: 'm' })
    expect(picks).toHaveLength(2)
    expect(picks.find((s) => s.c === 'A').s).toBe('2') // اختياره يبقى
    expect(picks.some((s) => s.c === 'B')).toBe(true)
    expect(picks.some((p, i) => picks.some((q, j) => i < j && sectionsConflict(p, q)))).toBe(false)
  })

  it('returns every schedule that fits, best first, each keeping the picks', () => {
    const B3 = sec('B', '3', [[[4], '0800', '0915']]) // خميس: يوم ثالث
    const { options, picks } = fillSchedule({ picked: [A1], courses: ['A', 'B'], sections: [A1, A2, B1, B2, B3], campus: 'm' })
    expect(options.map((o) => o.sections.map((s) => s.crn))).toEqual([
      ['A-1', 'B-2'], // أحد وثلاثاء بس
      ['A-1', 'B-3'], // + الخميس
    ]) // B1 يتعارض مع A1، فما يطلع
    expect(options.map((o) => o.days.length)).toEqual([2, 3])
    expect(picks).toBe(options[0].sections)
  })

  it('returns null when nothing fits around the picks', () => {
    const onlyClash = sec('B', '9', [[[1], '1000', '1115']]) // يتعارض مع A2
    expect(fillSchedule({ picked: [A2], courses: ['A', 'B'], sections: [A2, onlyClash], campus: 'm' }).picks).toBeNull()
  })
})

describe('prayer breaks', () => {
  it('are the fixed university breaks: Dhuhr 12:00–1:00, Asr 3:10–3:45', () => {
    expect(PRAYER_BREAKS.map((p) => [formatTime(p.start), formatTime(p.end)])).toEqual([
      ['١٢:٠٠ م', '١:٠٠ م'],
      ['٣:١٠ م', '٣:٤٥ م'],
    ])
  })
})

describe('searchCourses (رتّب جدولك بدون ملفات)', () => {
  const sections = [
    { c: 'نال 1220', g: 'm' },
    { c: 'نال 1220', g: 'm' },
    { c: 'احص 1001', g: 'm' },
    { c: 'عال 1322', g: 'f' },
    { c: 'ترخ 1001', g: 'm' },
  ]
  const names = { 'نال 1220': 'مقدمة في قواعد البيانات', 'احص 1001': 'أساسيات الإحصاء', 'عال 1322': 'أنظمة التشغيل' }
  const nameOf = (key) => names[key] ?? null
  const search = (query, extra = {}) => searchCourses({ query, sections, campus: 'm', nameOf, ...extra }).map((c) => c.key)

  it('finds a course by part of its name, ignoring hamza', () => {
    expect(search('قواعد')).toEqual(['نال 1220'])
    expect(search('اساسيات')).toEqual(['احص 1001'])
  })
  it('finds a course by its code, with or without the space and in Arabic digits', () => {
    expect(search('نال 1220')).toEqual(['نال 1220'])
    expect(search('نال١٢٢٠')).toEqual(['نال 1220'])
    expect(search('1001')).toEqual(['احص 1001'])
  })
  it('only lists courses with sections in the campus, with a known name, once each', () => {
    expect(search('التشغيل')).toEqual([])
    expect(search('ترخ')).toEqual([])
    expect(search('ن')).toEqual(['نال 1220'])
  })
  it('skips courses already added, and an empty search finds nothing', () => {
    expect(search('قواعد', { exclude: ['نال 1220'] })).toEqual([])
    expect(search('   ')).toEqual([])
  })
})

describe('sectionsText', () => {
  it('writes each section on its own lines, and skips a missing lecturer', () => {
    const list = [
      { c: 'نال 1337', crn: '11111', s: '171', g: 'f', t: 'نورة' },
      { c: 'حسب 1250', crn: '22222', s: '172', g: 'm', t: null },
    ]
    expect(sectionsText(list, (k) => `مادة ${k.split(' ')[1]}`)).toBe(
      'مادة 1337\nرقم المقرر 1337\nالرقم المرجعي 11111\nشعبة 171\nالدكتورة نورة\n\nمادة 1250\nرقم المقرر 1250\nالرقم المرجعي 22222\nشعبة 172',
    )
  })
})

describe('closed sections', () => {
  const open = { c: 'نال 1220', crn: '1', s: '171', g: 'm', seats: 5, m: [[[0], '0800', '0850', 0]], x: null }
  const closed = { ...open, crn: '2', s: '172', seats: 0, closed: true, m: [[[1], '1000', '1050', 0]] }

  it('are never used in a suggested schedule', () => {
    const r = buildSchedules({ courses: ['نال 1220'], sections: [open, closed], campus: 'm' })
    expect(r.schedules.map((s) => s.sections[0].crn)).toEqual(['1'])
  })

  it('leave the course missing when all its sections are closed', () => {
    const r = buildSchedules({ courses: ['نال 1220'], sections: [closed], campus: 'm' })
    expect(r.missing).toEqual(['نال 1220'])
    expect(r.schedules).toEqual([])
  })
})
