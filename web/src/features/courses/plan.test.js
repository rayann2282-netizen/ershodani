import { describe, it, expect } from 'vitest'
import { buildPlan, gradeStatus, otherPlanCourses, openGroups, loadHours, locksIfRemoved, reviewPlan, currentTermOptions, withCurrentCourses, dropImpact, progressSummary, unmetPrereqs } from './plan.js'
import { demoStudent, studentForState } from '../../data/mockStudents.js'

describe('gradeStatus', () => {
  it('reads the official grade codes', () => {
    expect(gradeStatus('د')).toBe('passed')
    expect(gradeStatus('ند')).toBe('passed')
    expect(gradeStatus('هـ')).toBe('failed')
    expect(gradeStatus('ح')).toBe('failed')
    expect(gradeStatus('هد')).toBe('failed')
    expect(gradeStatus('ع')).toBe('withdrawn')
    expect(gradeStatus('م')).toBe('in-progress')
    expect(gradeStatus('ل')).toBe('in-progress')
  })
})

describe('buildPlan — demo student', () => {
  const plan = buildPlan({ student: demoStudent })

  it('gives 5 courses and 16 of 19 hours', () => {
    expect(plan.courseCount).toBe(5)
    expect(plan.totalHours).toBe(16)
    expect(plan.maxHours).toBe(19)
    expect(plan.remainingHours).toBe(3)
  })

  it('puts only the failed course first (mandatory university courses are not late)', () => {
    expect(plan.late.map((c) => c.key)).toEqual(['نال 1200'])
    expect(plan.late[0].reason).toBe('failed')
  })

  it('locks علاقات الأعمال because of كفاءات الإدارة, and keeps أنظمة التشغيل open', () => {
    expect(plan.late[0].locks).toEqual(['نال 1290'])
    expect(plan.eligible.map((c) => c.key)).toContain('عال 1322') // needs عال 1242 + نال 1130 (official plan)
  })

  it('shows next-level courses whose prerequisite is in this plan as locked', () => {
    expect(plan.locked.slice(1).map((c) => c.key)).toEqual(['نال 1350', 'نال 1310', 'نال 1321'])
  })
})

describe('buildPlan — equivalent old courses', () => {
  it('counts an old three-semester course as its new equivalent', () => {
    // «عال 1141» (old) = «عال 1241» البرمجة الشيئية, so تراكيب البيانات is open.
    const student = {
      transcript: [{ course: 'عال 1141', grade: 'ب' }],
      currentLevel: { level: 4, courses: ['عال 1242'] },
      remainingLevels: [],
      mandatoryUniversity: [],
    }
    const plan = buildPlan({ student })
    expect(plan.eligible.map((c) => c.key)).toEqual(['عال 1242'])
    expect(plan.locked).toEqual([])
  })
})

describe('buildPlan — filling from the next level', () => {
  // Like a real student: level 4 has only 3 courses left, level 5 has open courses.
  const student = {
    transcript: ['نال 1130', 'نال 1235', 'نال 1200', 'عال 1241', 'عال 1242', 'نال 1220'].map((course) => ({ course, grade: 'ب' })),
    currentLevel: { level: 4, courses: ['حسب 1250', 'نال 1241', 'نال 1290'] },
    remainingLevels: [
      { level: 4, courses: ['حسب 1250', 'نال 1241', 'نال 1290'] },
      { level: 5, courses: ['عال 1322', 'نال 1350', 'نال 1310', 'نال 1321'] },
    ],
    mandatoryUniversity: ['قرأ 1001', 'نحو 1001'],
  }
  const plan = buildPlan({ student })

  it('adds open level 5 courses after level 4, up to the limit', () => {
    expect(plan.eligible.map((c) => c.key)).toEqual(['حسب 1250', 'نال 1241', 'نال 1290', 'عال 1322', 'نال 1321'])
    expect(plan.totalHours).toBe(16)
  })

  it('locks level 5 courses whose prerequisite is taken this term', () => {
    expect(plan.locked).toEqual([
      { key: 'نال 1350', blockedBy: ['حسب 1250'] },
      { key: 'نال 1310', blockedBy: ['نال 1241'] },
    ])
  })

  it('never adds a course that would go over the limit', () => {
    const tight = buildPlan({ student, maxHours: 13 })
    expect(tight.eligible.map((c) => c.key)).toEqual(['حسب 1250', 'نال 1241', 'نال 1290', 'عال 1322'])
    expect(tight.totalHours).toBe(12)
  })
})

describe('buildPlan — states', () => {
  it('marks a withdrawn course with its own reason', () => {
    const plan = buildPlan({ student: studentForState('withdrawn') })
    expect(plan.late[0].reason).toBe('withdrawn')
  })

  it('counts an in-progress course as passed, with a condition', () => {
    const plan = buildPlan({ student: studentForState('in-progress') })
    const pm = plan.eligible.find((c) => c.key === 'نال 1241')
    expect(pm.conditionalOn).toEqual(['نال 1235'])
  })

  it('suggests deferring a chosen requirement first when over 19 hours', () => {
    const plan = buildPlan({ student: studentForState('full'), chosenElectives: ['ذاع 1001'] })
    expect(plan.totalHours).toBe(21)
    expect(plan.overBy).toBe(2)
    expect(plan.deferSuggestion).toBe('ذاع 1001')
  })

  it('never suggests a course that locks a mandatory course', () => {
    const plan = buildPlan({ student: studentForState('full') }) // 19 hours: at the limit
    const tight = buildPlan({ student: studentForState('full'), maxHours: 17 }) // 2 over a 17-hour limit
    expect(plan.overBy).toBe(0)
    expect(tight.deferSuggestion).toBe('احص 1011')
  })

  it('drops a deferred course from the total', () => {
    const plan = buildPlan({ student: studentForState('full'), chosenElectives: ['ذاع 1001'], deferred: ['ذاع 1001'] })
    expect(plan.totalHours).toBe(19)
    expect(plan.overBy).toBe(0)
  })

  it('is empty when nothing is left', () => {
    expect(buildPlan({ student: studentForState('empty') }).isEmpty).toBe(true)
  })
})

describe('openGroups', () => {
  it('keeps only groups that are not complete', () => {
    const groups = openGroups(demoStudent.groups)
    expect(groups.map((g) => g.name)).toEqual(['المهارات التواصلية والشخصية', 'المهارات المهنية وسوق العمل', 'متطلب جامعي ٥'])
    expect(groups[1].remaining).toBe(1)
  })
})

describe('loads', () => {
  it('maps light, medium and heavy to 12, 15 and 19 hours (unknown = heavy)', () => {
    expect(['light', 'medium', 'heavy', 'nonsense'].map(loadHours)).toEqual([12, 15, 19, 19])
  })

  it('fills fewer next-level courses on a lighter load', () => {
    const student = {
      transcript: ['نال 1130', 'نال 1235', 'نال 1200', 'عال 1241', 'عال 1242', 'نال 1220'].map((course) => ({ course, grade: 'ب' })),
      currentLevel: { level: 4, courses: ['حسب 1250', 'نال 1241', 'نال 1290'] },
      remainingLevels: [{ level: 5, courses: ['عال 1322', 'نال 1350', 'نال 1310', 'نال 1321'] }],
      mandatoryUniversity: [],
    }
    const light = buildPlan({ student, maxHours: loadHours('light') })
    expect(light.eligible.map((c) => c.key)).toEqual(['حسب 1250', 'نال 1241', 'نال 1290', 'عال 1322'])
    expect(light.totalHours).toBe(12)
  })

  it('never drops courses of the current level: a light load can go over the limit', () => {
    const plan = buildPlan({ student: demoStudent, maxHours: loadHours('light') })
    expect(plan.overBy).toBeGreaterThan(0)
    expect(plan.maxHours).toBe(12)
  })
})

describe('locksIfRemoved', () => {
  it('lists the courses a removed course would lock, direct ones first', () => {
    // كفاءات الإدارة (نال 1200) متطلب لعلاقات الأعمال (نال 1290).
    const locks = locksIfRemoved('نال 1200', { transcript: [] })
    expect(locks[0]).toBe('نال 1290')
  })

  it('skips courses the student already passed', () => {
    const locks = locksIfRemoved('نال 1200', { transcript: [{ course: 'نال 1290', grade: 'ب' }] })
    expect(locks).not.toContain('نال 1290')
  })

  it('locks nothing for a course that is no one’s prerequisite', () => {
    expect(locksIfRemoved('ذاع 1001', { transcript: [] })).toEqual([])
  })
})

describe('reviewPlan — is the student still on their study plan?', () => {
  it('is on track when nothing was removed', () => {
    const review = reviewPlan({ student: demoStudent })
    expect(review.onTrack).toBe(true)
    expect(review.behindHours).toBe(0)
    expect(review.willLock).toEqual([])
  })

  it('warns when a late course is removed, and lists what it will lock', () => {
    const review = reviewPlan({ student: demoStudent, removed: ['نال 1200'] })
    expect(review.onTrack).toBe(false)
    expect(review.removedLate).toEqual(['نال 1200'])
    expect(review.behindHours).toBe(2)
    expect(review.willLock).toEqual(['نال 1290', 'نال 1480', 'نال 1497', 'نال 1483'])
  })

  it('adds up hours from removed current-level courses, without counting a lock twice', () => {
    const review = reviewPlan({ student: demoStudent, removed: ['نال 1220', 'نال 1241'] })
    expect(review.removedLevel).toEqual(['نال 1220', 'نال 1241'])
    expect(review.behindHours).toBe(7) // ٤ + ٣
    const unique = new Set(review.willLock)
    expect(unique.size).toBe(review.willLock.length)
    expect(review.willLock).toContain('نال 1310')
  })

  it('does not list a course as locked if the student removed it too', () => {
    const review = reviewPlan({ student: demoStudent, removed: ['حسب 1250', 'نال 1350'] })
    expect(review.willLock).toEqual([])
  })

  it('ignores removed courses that are not in the plan', () => {
    const review = reviewPlan({ student: demoStudent, removed: ['ذاع 1001'] })
    expect(review.onTrack).toBe(true)
  })
})

describe('buildPlan — files downloaded mid-term', () => {
  // الطالب يدرس مواد مستواه الحين: بدون تقدير في السجل = «م».
  const nowStudying = ['نال 1220', 'نال 1241', 'حسب 1250', 'عال 1322']
  const student = {
    ...demoStudent,
    transcript: [...demoStudent.transcript, ...nowStudying.map((course) => ({ course, grade: 'م' }))],
  }
  const plan = buildPlan({ student })

  it('leaves the courses taken this term out of the next plan', () => {
    const keys = [...plan.late, ...plan.eligible].map((c) => c.key)
    for (const key of nowStudying) expect(keys).not.toContain(key)
  })

  it('moves on to the next level', () => {
    expect(plan.eligible.length).toBeGreaterThan(0)
    expect(plan.eligible.every((c) => c.level > demoStudent.currentLevel.level)).toBe(true)
  })

  it('lists the courses the student is taking now', () => {
    expect(plan.inProgress).toEqual(expect.arrayContaining(nowStudying))
  })

  it('does not count a course taken now as locked if another is removed', () => {
    expect(locksIfRemoved('نال 1200', student)).not.toContain('نال 1220')
  })
})

describe('«وش تدرس هالترم؟» — picking this term’s courses by hand', () => {
  it('lists late courses, then the current level and the ones after it, each course once', () => {
    const { sections } = currentTermOptions(demoStudent)
    expect(sections[0]).toEqual({ kind: 'late', keys: ['نال 1200'] })
    expect(sections[1].kind).toBe('level')
    expect(sections[1].level).toBe(demoStudent.currentLevel.level)
    expect(sections[1].keys).toEqual(expect.arrayContaining(['نال 1220', 'نال 1241', 'حسب 1250', 'عال 1322']))
    const all = sections.flatMap((s) => s.keys)
    expect(new Set(all).size).toBe(all.length)
  })

  // طالبة عليها مادة من المستوى ٢ ومادة من ٣، وتدرس الحين مواد المستوى ٤: لازم تلقاها.
  it('lists every remaining level, not only the first two (a student behind in old levels takes higher ones)', () => {
    const student = {
      ...demoStudent,
      transcript: [],
      currentLevel: { level: 2, courses: ['نجل 1050'] },
      remainingLevels: [
        { level: 2, courses: ['نجل 1050'] },
        { level: 3, courses: ['عال 1241'] },
        { level: 4, courses: ['نال 1220', 'عال 1242'] },
        { level: 5, courses: ['عال 1322'] },
      ],
    }
    const levels = currentTermOptions(student).sections.filter((s) => s.kind === 'level')
    expect(levels.map((s) => s.level)).toEqual([2, 3, 4, 5])
    expect(levels[2].keys).toEqual(['نال 1220', 'عال 1242'])
  })

  it('still lists the current level for an older saved record with no remaining levels', () => {
    const student = { ...demoStudent, transcript: [], remainingLevels: undefined, currentLevel: { level: 4, courses: ['نال 1220'] } }
    expect(currentTermOptions(student).sections.find((s) => s.kind === 'level')).toEqual({ kind: 'level', level: 4, keys: ['نال 1220'] })
  })

  it('lists every open university requirement group, not only the mandatory courses', () => {
    const student = {
      ...demoStudent,
      mandatoryUniversity: ['قرأ 1001'],
      groups: [
        { name: 'المهارات المهنية', required: 2, passed: 1, options: ['دار 1001', 'ذاع 1001'], names: {} },
        { name: 'قسم مكتمل', required: 1, passed: 1, options: ['حيا 1001'], names: {} },
      ],
    }
    const { sections } = currentTermOptions(student)
    expect(sections.find((s) => s.kind === 'university').keys).toEqual(['قرأ 1001'])
    expect(sections.find((s) => s.kind === 'group')).toEqual({ kind: 'group', name: 'المهارات المهنية', keys: ['دار 1001', 'ذاع 1001'] })
    expect(sections.some((s) => s.name === 'قسم مكتمل')).toBe(false)
  })

  it('pre-selects the courses the file shows with no grade', () => {
    const student = { ...demoStudent, transcript: [...demoStudent.transcript, { course: 'نال 1220', grade: 'م' }] }
    expect(currentTermOptions(student).detected).toContain('نال 1220')
  })

  it('turns the picked courses into in-progress (م), and keeps passed ones', () => {
    const transcript = [{ course: 'نال 1200', grade: 'هـ' }, { course: 'نال 1130', grade: 'ب' }]
    const merged = withCurrentCourses(transcript, ['نال 1200', 'نال 1130', 'نال 1220'])
    const grade = (key) => merged.find((t) => t.course === key)?.grade
    expect(grade('نال 1200')).toBe('م') // يعيدها الحين
    expect(grade('نال 1130')).toBe('ب') // خلّصها: ما نلمسها
    expect(grade('نال 1220')).toBe('م')
    expect(merged).toHaveLength(3)
  })

  it('makes the plan start from the next term', () => {
    const picked = ['نال 1200', 'نال 1220', 'نال 1241', 'حسب 1250', 'عال 1322']
    const plan = buildPlan({ student: { ...demoStudent, transcript: withCurrentCourses(demoStudent.transcript, picked) } })
    const keys = [...plan.late, ...plan.eligible].map((c) => c.key)
    for (const key of picked) expect(keys).not.toContain(key)
    expect(plan.inProgress).toEqual(expect.arrayContaining(picked))
  })
})

describe('dropping a course this term (حذف)', () => {
  const current = ['نال 1200', 'نال 1220', 'نال 1241', 'حسب 1250', 'عال 1322', 'نال 1290']

  it('marks a course the student will drop as withdrawn (ع), the rest as in progress (م)', () => {
    const t = withCurrentCourses([], ['نال 1220', 'نال 1241'], ['نال 1241'])
    expect(t.find((x) => x.course === 'نال 1220').grade).toBe('م')
    expect(t.find((x) => x.course === 'نال 1241').grade).toBe('ع')
  })

  it('shows what dropping locks, and the course that needs it right after', () => {
    const r = dropImpact({ student: demoStudent, current, key: 'نال 1241' })
    expect(r.delays).toBe(true)
    expect(r.direct).toEqual(expect.arrayContaining(['نال 1310']))
    expect(r.chain).toEqual(expect.arrayContaining(['نال 1310', 'نال 1480', 'نال 1382', 'نال 1483']))
    expect(r.lost).toEqual(['نال 1310']) // كانت في خطة الترم الجاي، وراحت
  })

  it('says dropping does not delay when nothing needs the course', () => {
    const r = dropImpact({ student: demoStudent, current, key: 'نال 1200' })
    expect(r.delays).toBe(false)
    expect(r.chain).toEqual([])
  })

  // نال 1220 (٤) + عال 1242 (٤) + نال 1241 (٣) + حسب 1250 (٣) = ١٤ ساعة.
  it('warns when dropping takes this term under 12 hours, and not when it stays at 12 or more', () => {
    const load = ['نال 1220', 'عال 1242', 'نال 1241', 'حسب 1250']
    const under = dropImpact({ student: demoStudent, current: load, key: 'عال 1242' })
    expect(under.hoursLeft).toBe(10)
    expect(under.underMin).toBe(true)
    const ok = dropImpact({ student: demoStudent, current: [...load, 'نال 1290'], key: 'نال 1241' }) // ١٦ − ٣ = ١٣
    expect(ok.hoursLeft).toBe(13)
    expect(ok.underMin).toBe(false)
  })

  it('counts courses already marked to drop when it adds up the hours left', () => {
    const r = dropImpact({ student: demoStudent, current: ['نال 1220', 'عال 1242', 'نال 1241', 'حسب 1250', 'نال 1290'], dropping: ['حسب 1250'], key: 'نال 1290' })
    expect(r.hoursLeft).toBe(11)
  })

  it('puts the dropped course first in next term’s plan', () => {
    const student = { ...demoStudent, transcript: withCurrentCourses(demoStudent.transcript, current, ['حسب 1250']) }
    const plan = buildPlan({ student })
    expect(plan.late.map((c) => c.key)).toContain('حسب 1250')
    expect(plan.late.find((c) => c.key === 'حسب 1250').reason).toBe('withdrawn')
  })
})

describe('progressSummary', () => {
  it('counts earned hours against what is left, and after this term', () => {
    const p = progressSummary(demoStudent)
    expect(p.earned).toBe(55)
    expect(p.total).toBeGreaterThan(p.earned)
    expect(p.percent).toBe(Math.round((55 / p.total) * 100))
    expect(p.afterThisTerm).toBe(p.percent) // ما حدد مواد هالترم

    const taking = progressSummary({ ...demoStudent, transcript: withCurrentCourses(demoStudent.transcript, ['نال 1220']) })
    expect(taking.afterThisTerm).toBeGreaterThan(taking.percent)
  })
})

describe('major electives (choose 3 of 27)', () => {
  const majorGroup = { name: 'نظم معلومات الإختيارية', required: 3, passed: 0, options: ['نال 1357', 'نال 1470'], names: {} }
  const student = { ...demoStudent, groups: [majorGroup] }

  it('says which prerequisite is missing, and counts a course taken this term as done', () => {
    expect(unmetPrereqs('نال 1470', { transcript: [] })).toEqual(['نال 1341']) // الحوسبة السحابية ← البنية التحتية
    expect(unmetPrereqs('نال 1470', { transcript: [{ course: 'نال 1341', grade: 'م' }] })).toEqual([])
  })

  it('adds a chosen elective at 3 hours, and leaves out one whose prerequisite is missing', () => {
    const passed = { ...student, transcript: [...student.transcript, { course: 'نال 1241', grade: 'ب' }] }
    const plan = buildPlan({ student: passed, chosenElectives: ['نال 1357', 'نال 1470'] }) // ذكاء الأعمال متاحة، الحوسبة السحابية لا
    expect(plan.electives).toEqual([{ key: 'نال 1357', hours: 3 }])
  })

  it('lists the group in «وش تدرس هالترم؟»', () => {
    expect(currentTermOptions(student).sections.find((s) => s.kind === 'group')).toEqual({ kind: 'group', name: 'نظم معلومات الإختيارية', keys: ['نال 1357', 'نال 1470'] })
  })

  it('counts what is left of the group at 3 hours a course in the progress', () => {
    const without = progressSummary({ ...demoStudent, groups: [] })
    expect(progressSummary(student).total - without.total).toBe(9)
  })

  it('does not count an elective as «locked» when the student drops its prerequisite', () => {
    expect(locksIfRemoved('نال 1341', { transcript: [] })).not.toContain('نال 1470')
  })
})

describe('adding courses above the load (up to 19)', () => {
  const student = {
    transcript: ['نال 1130', 'نال 1235', 'نال 1200', 'عال 1241', 'عال 1242', 'نال 1220'].map((course) => ({ course, grade: 'ب' })),
    currentLevel: { level: 4, courses: ['حسب 1250', 'نال 1241', 'نال 1290'] },
    remainingLevels: [{ level: 5, courses: ['عال 1322', 'نال 1350', 'نال 1310', 'نال 1321'] }],
    mandatoryUniversity: [],
    groups: [],
  }
  const light = buildPlan({ student, maxHours: 12 }) // ١٢ ساعة تلقائي: مستوى ٤ (٨) + أنظمة التشغيل (٤)

  it('lists available plan courses the load left out, not the locked ones', () => {
    // قواعد البيانات متاحة. الفنتك وبنية المؤسسات متطلبها في خطة هالترم: مقفلة.
    expect(otherPlanCourses({ student, plan: light })).toEqual(['نال 1321'])
  })

  it('adds a chosen plan course above the load without a warning, and says how much is left to 19', () => {
    const plan = buildPlan({ student, maxHours: 12, chosenElectives: ['نال 1321'] })
    expect(plan.electives.map((c) => c.key)).toEqual(['نال 1321'])
    expect(plan.totalHours).toBe(16)
    expect(plan.extraHours).toBe(4)
    expect(plan.overBy).toBe(0)
    expect(plan.remainingHours).toBe(3)
  })

  it('warns only when the whole plan goes over 19', () => {
    const plan = buildPlan({ student, maxHours: 12, chosenElectives: ['نال 1321', 'ذاع 1001', 'دار 1001'] })
    expect(plan.totalHours).toBe(20)
    expect(plan.overBy).toBe(1)
    expect(plan.limit).toBe(19)
  })

  it('does not count a chosen course twice when a heavier load fills it anyway', () => {
    const heavy = buildPlan({ student, maxHours: 19, chosenElectives: ['نال 1321'] })
    expect(heavy.eligible.map((c) => c.key)).toContain('نال 1321')
    expect(heavy.electives).toEqual([])
    expect(heavy.totalHours).toBe(16)
  })
})

describe('a withdrawn or failed general course', () => {
  // انسحب من «مهارات الاتصال» (عامة) ورسب في «ذكاء الأعمال» (اختياري تخصص).
  const student = {
    ...demoStudent,
    transcript: [...demoStudent.transcript, { course: 'ذاع 1001', grade: 'ع' }, { course: 'نال 1357', grade: 'هـ' }],
  }

  it('is not «late»: only mandatory major courses are', () => {
    const plan = buildPlan({ student })
    expect(plan.late.map((c) => c.key)).toEqual(['نال 1200'])
    expect(plan.electives).toEqual([])
  })

  it('can still be added back by hand', () => {
    const plan = buildPlan({ student, chosenElectives: ['ذاع 1001'] })
    expect(plan.electives.map((c) => c.key)).toEqual(['ذاع 1001'])
  })

  it('shows in its group on «وش تدرس هالترم؟», not under late', () => {
    const groupStudent = { ...student, groups: [{ name: 'المهارات التواصلية والشخصية', required: 1, passed: 0, options: ['ذاع 1001', 'حيا 1001'], names: {} }] }
    const { sections } = currentTermOptions(groupStudent)
    expect(sections.find((x) => x.kind === 'late').keys).not.toContain('ذاع 1001')
    expect(sections.find((x) => x.kind === 'group').keys).toContain('ذاع 1001')
  })
})
