import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { demoStudent } from '../../data/mockStudents.js'
import { registerCourseNames } from '../../data/studyPlan.js'
import { EMPTY_PROGRESS, eraseAll, loadProgress, progressAfterUpload, saveProgress } from '../../lib/progressStore.js'
import { DEFAULT_LOAD, gradeStatus, loadHours, withCurrentCourses } from './plan.js'

// Context = مكان واحد نحفظ فيه بيانات الطالب، وأي شاشة تقدر تقراها
// بدون ما نمررها من شاشة لشاشة. كل شي ينحفظ في جهازه عن طريق progressStore.
const StudentContext = createContext(null)

// المتطلبات الجامعية الإجبارية (القرآن، المهارات اللغوية) ياخذها أي ترم،
// فنحطها أول قسم في «اختر متطلباتك» بدل ما تكون «متأخرة».
export function withMandatoryGroup(groups, mandatoryUniversity) {
  if (!mandatoryUniversity?.length) return groups
  return [{ name: 'متطلب جامعي إجباري', required: mandatoryUniversity.length, passed: 0, options: mandatoryUniversity, names: {} }, ...groups]
}

// من اللي قريناه من ملفاته ← نفس شكل الطالب اللي تستخدمه الخطة.
function studentFromRecord(record, markedPassed) {
  const transcript = record.transcript.map((t) => (markedPassed.includes(t.course) ? { ...t, grade: 'ند' } : t))
  return {
    transcript,
    currentLevel: record.currentLevel,
    remainingLevels: record.remainingLevels ?? [],
    mandatoryUniversity: record.mandatoryUniversity,
    groups: withMandatoryGroup(record.groups, record.mandatoryUniversity),
    summary: {
      cumulativeGpa: record.summary.cumulativeGpa,
      earnedHours: record.summary.earnedHours,
      // الساعات اللي داخلة في المعدل. الملفات اللي انرفعت قبل ما نحسبها ما فيها، فناخذ المكتسبة.
      gpaHours: record.summary.gpaHours ?? record.summary.earnedHours,
      passedCount: transcript.filter((t) => gradeStatus(t.grade) === 'passed').length,
    },
  }
}

export function StudentProvider({ children }) {
  // نقرأ المحفوظ في جهازه مرة وحدة أول ما يفتح الموقع.
  const [progress, setProgress] = useState(() => {
    const saved = loadProgress()
    saved.record?.groups?.forEach((g) => registerCourseNames(g.names))
    return saved
  })

  // كل ما تغيّر شي: نحفظه في جهازه.
  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  const { markedPassed, chosenElectives, gpaInputs, record, current, dropping } = progress
  const setMarkedPassed = (list) => setProgress((p) => ({ ...p, markedPassed: list }))
  const setChosenElectives = (list) => setProgress((p) => ({ ...p, chosenElectives: list }))
  const setGpaInputs = (inputs) => setProgress((p) => ({ ...p, gpaInputs: inputs }))
  // لو شال مادة من «مواد هالترم»، تنشال من «بحذفها» بعد.
  const setCurrent = (list) => setProgress((p) => ({ ...p, current: list, dropping: p.dropping.filter((c) => list.includes(c)) }))
  const setDropping = (list) => setProgress((p) => ({ ...p, dropping: list }))
  // «ابدأ من جديد» في صفحة التأكيد: الحمل واللي شاله ومواد هالترم يبقون.
  const resetProgress = () => setProgress((p) => ({ ...EMPTY_PROGRESS, record: p.record, load: p.load, removed: p.removed, current: p.current, dropping: p.dropping }))

  // الطالب رفع ملفين وانقروا: نبدّل القديم. يرجع null (ما فيه شي ممكن يفشل هنا).
  function applyUpload(parsed) {
    parsed.report.groups.forEach((g) => registerCourseNames(g.names))
    setProgress((p) => progressAfterUpload(parsed, p))
    return null
  }

  // «امسح بياناتي من هالجهاز»
  function eraseEverything() {
    eraseAll()
    setProgress({ ...EMPTY_PROGRESS })
  }

  // بيانات الطالب الحقيقية لو رفع ملفاته. الطالب الوهمي بس لصفحات التجربة (?state=...).
  // baseStudent = من ملفاته بس. student = نفسه، ومعه مواد هالترم كـ«م» (هذا اللي تستخدمه الخطة).
  const baseStudent = useMemo(
    () => (record ? studentFromRecord(record, markedPassed) : { ...demoStudent, groups: withMandatoryGroup(demoStudent.groups, demoStudent.mandatoryUniversity) }),
    [record, markedPassed],
  )
  const student = useMemo(() => ({ ...baseStudent, transcript: withCurrentCourses(baseStudent.transcript, current, dropping) }), [baseStudent, current, dropping])

  // الحمل (خفيف، متوسط، ثقيل) والمواد اللي شالها من خطته: ينحفظون مع باقي تقدمه.
  // نحفظ اختياراته بس، والخطة نفسها تنحسب كل مرة.
  const load = progress.load ?? DEFAULT_LOAD
  const removed = progress.removed
  const setLoad = (next) => setProgress((p) => ({ ...p, load: next }))
  const setRemoved = (list) => setProgress((p) => ({ ...p, removed: list }))

  const value = { student, hasRecord: Boolean(record), loaded: true, eraseEverything, chosenElectives, setChosenElectives, markedPassed, setMarkedPassed, gpaInputs, setGpaInputs, resetProgress, applyUpload, current, setCurrent, dropping, setDropping, baseStudent, load, setLoad, maxHours: loadHours(load), removed, setRemoved }
  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>
}

export function useStudent() {
  return useContext(StudentContext)
}
