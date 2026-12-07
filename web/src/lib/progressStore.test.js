import { describe, it, expect, vi } from 'vitest'

// ما نكلم Supabase في الاختبار: نختبر بس تجهيز الصف قبل الحفظ.
vi.mock('./supabaseClient.js', () => ({ supabase: {} }))
const { planChoicesRow } = await import('./progressStore.js')

describe('planChoicesRow — plan choices before saving', () => {
  it('keeps a known load and the removed courses', () => {
    expect(planChoicesRow({ load: 'medium', removed: ['نال 1220'] })).toEqual({ study_load: 'medium', removed_courses: ['نال 1220'] })
  })

  it('saves an unknown or missing load as null (the default)', () => {
    expect(planChoicesRow({ load: 'huge', removed: [] }).study_load).toBeNull()
    expect(planChoicesRow({ load: null, removed: [] }).study_load).toBeNull()
  })

  it('drops repeats and empty codes, and caps the list at 40', () => {
    expect(planChoicesRow({ load: null, removed: ['نال 1220', 'نال 1220', '', 5] }).removed_courses).toEqual(['نال 1220'])
    const many = Array.from({ length: 50 }, (_, i) => `نال ${1000 + i}`)
    expect(planChoicesRow({ load: null, removed: many }).removed_courses).toHaveLength(40)
  })
})
