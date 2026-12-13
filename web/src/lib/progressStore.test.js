import { describe, it, expect, beforeEach, vi } from 'vitest'
import { EMPTY_PROGRESS, cleanProgress, codeList, eraseAll, loadProgress, progressAfterUpload, saveProgress } from './progressStore.js'

// localStorage وهمي: نفس اللي في المتصفح، بس في الذاكرة.
function fakeStorage() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    keys: () => [...data.keys()],
  }
}

let storage
beforeEach(() => {
  storage = fakeStorage()
  // Object.keys(localStorage) في المتصفح يرجع المفاتيح، فنسوي نفسها هنا.
  vi.stubGlobal('localStorage', new Proxy(storage, { ownKeys: () => storage.keys(), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }))
})

// طالب مخترع (مو ملف طالب حقيقي).
const record = {
  transcript: [{ course: 'نال 1200', name: 'مادة تجربة', grade: 'أ', term: '144710' }],
  currentLevel: { level: 3, courses: ['نال 1220'] },
  remainingLevels: [],
  mandatoryUniversity: [],
  groups: [],
  summary: { cumulativeGpa: 4.2, earnedHours: 30 },
  readAt: '2026-12-01T00:00:00.000Z',
}

describe('codeList — a list of course codes', () => {
  it('drops repeats, empty codes and non-text, and caps the list', () => {
    expect(codeList(['نال 1220', 'نال 1220', '', 5])).toEqual(['نال 1220'])
    expect(codeList(null)).toEqual([])
    expect(codeList(Array.from({ length: 20 }, (_, i) => `نال ${1000 + i}`), 15)).toHaveLength(15)
  })
})

describe('cleanProgress — checks the saved data', () => {
  it('returns empty progress for broken data', () => {
    expect(cleanProgress(null)).toEqual(EMPTY_PROGRESS)
    expect(cleanProgress('hello')).toEqual(EMPTY_PROGRESS)
  })

  it('keeps a known load and drops an unknown one', () => {
    expect(cleanProgress({ load: 'medium' }).load).toBe('medium')
    expect(cleanProgress({ load: 'huge' }).load).toBeNull()
  })

  it('drops a record that is missing its parts', () => {
    expect(cleanProgress({ record: { transcript: 'x' } }).record).toBeNull()
    expect(cleanProgress({ record }).record).toEqual(record)
  })

  it('keeps only text in the GPA inputs', () => {
    expect(cleanProgress({ gpaInputs: { current: '٤٫٢', earned: 30, planned: null, target: '٤٫٥' } }).gpaInputs).toEqual({ current: '٤٫٢', earned: null, planned: null, target: '٤٫٥' })
  })
})

describe('saving on the device', () => {
  it('reads back what it saved', () => {
    const progress = { ...EMPTY_PROGRESS, markedPassed: ['نال 1220'], load: 'light', record }
    saveProgress(progress)
    expect(loadProgress()).toEqual(progress)
  })

  it('starts empty when nothing is saved or the saved text is broken', () => {
    expect(loadProgress()).toEqual(EMPTY_PROGRESS)
    storage.setItem('ershodani.progress.v1', '{broken')
    expect(loadProgress()).toEqual(EMPTY_PROGRESS)
  })

  it('erases everything the site saved, and nothing else', () => {
    saveProgress({ ...EMPTY_PROGRESS, record })
    storage.setItem('ershodani.campus', 'f')
    storage.setItem('other.site', 'keep')
    eraseAll()
    expect(storage.keys()).toEqual(['other.site'])
  })
})

describe('progressAfterUpload — new files replace the old ones', () => {
  const report = {
    currentLevel: { level: 4, courses: ['نال 1330'] },
    remainingLevels: [],
    mandatoryUniversity: ['سلم 1001'],
    groups: [{ name: 'اختياري', options: ['ذاع 1001'], names: {} }],
  }
  const transcript = { transcript: [{ course: 'نال 1220', grade: 'ب' }, { course: 'نال 1300', grade: 'هـ' }], summary: { cumulativeGpa: 4.0, earnedHours: 45 } }
  const previous = { ...EMPTY_PROGRESS, load: 'heavy', markedPassed: ['نال 1220', 'نال 1300'], chosenElectives: ['ذاع 1001', 'ذاع 9999'], current: ['نال 1330'], dropping: ['نال 1330'] }

  it('keeps «لا، خلصتها» only for courses he hasn’t passed in the new transcript', () => {
    expect(progressAfterUpload({ report, transcript }, previous).markedPassed).toEqual(['نال 1300'])
  })

  it('keeps chosen requirements only if they are still open, and keeps the load', () => {
    const next = progressAfterUpload({ report, transcript }, previous)
    expect(next.chosenElectives).toEqual(['ذاع 1001'])
    expect(next.load).toBe('heavy')
  })

  it('clears this term’s courses and saves the new record', () => {
    const next = progressAfterUpload({ report, transcript }, previous, 'T')
    expect(next.current).toEqual([])
    expect(next.dropping).toEqual([])
    expect(next.record).toEqual({ transcript: transcript.transcript, currentLevel: report.currentLevel, remainingLevels: [], mandatoryUniversity: ['سلم 1001'], groups: report.groups, summary: { cumulativeGpa: 4.0, earnedHours: 45, gpaHours: null }, readAt: 'T' })
  })
})
