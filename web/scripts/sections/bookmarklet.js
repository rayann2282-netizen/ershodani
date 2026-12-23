// زر «صدّر الشعب» (bookmarklet): يشتغل في صفحة «تصفح الشعب» بالخدمات الذاتية،
// في متصفح صاحب الموقع وهو مسجّل دخول. يسحب الشعب اللي يحتاجها الموقع وينزّلها ملف JSON.
// ما يرسل شي لأي مكان، وما يقرأ كلمة المرور. build-page.mjs يحط القوائم مكان __CODES__ و__TERM__.
;(async () => {
  const CODES = __CODES__ // مواد الخطة (غير مواد ١٠٠١)، مثل «نال 1220»
  const DEFAULT_TERM = '__TERM__'
  const BASE = '/StudentRegistrationSsb/ssb'
  const H = { 'X-Requested-With': 'XMLHttpRequest' }
  const KEY = 'ershodani.export'
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

  if (location.host !== 'bstureg.imamu.edu.sa') {
    alert('افتح «تصفح الشعب» في الخدمات الذاتية أول (وأنت مسجّل دخول)، وبعدين اضغط الزر.')
    return
  }
  if (window.__ershodaniExport) return
  window.__ershodaniExport = true

  const box = document.createElement('div')
  box.dir = 'rtl'
  box.style.cssText = 'position:fixed;top:12px;left:12px;right:12px;z-index:99999;padding:16px;border-radius:12px;background:#0f2f3a;color:#fff;font:16px/1.6 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)'
  document.body.appendChild(box)
  const say = (t) => { box.textContent = t }

  const term = prompt('رمز الترم؟ الأول = السنة + 10، الثاني = السنة + 20 (مثلاً 144820)', DEFAULT_TERM)
  if (!term || !/^\d{6}$/.test(term.trim())) { box.remove(); window.__ershodaniExport = false; return }

  const subjects = [...new Set(CODES.map((c) => c.split(' ')[0]))]
  const queries = [...subjects.map((s) => ({ s })), { n: '1001' }] // مواد ١٠٠١ (المتطلبات الجامعية) كلها بطلب واحد
  const keep = (d) => d.courseNumber === '1001' || CODES.includes(d.subject + ' ' + d.courseNumber)

  let st = JSON.parse(localStorage.getItem(KEY) || 'null')
  if (!st || st.term !== term || !st.short) st = { term, done: [], rows: {}, fac: {}, short: [] }
  const save = () => localStorage.setItem(KEY, JSON.stringify(st))
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  class Expired extends Error {}
  // لما تنتهي الجلسة، الخدمات الذاتية تحوّل لصفحة الدخول: يا يفشل الطلب، يا يرجع صفحة بدل JSON.
  async function send(url, options = {}) {
    try { return await fetch(BASE + url, { credentials: 'include', ...options, headers: { ...H, ...options.headers } }) } catch { throw new Expired() }
  }
  async function getJson(url) {
    const text = await (await send(url)).text()
    try { return JSON.parse(text) } catch { throw new Expired() }
  }
  async function chooseTerm() {
    await send('/term/search?mode=search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: 'term=' + term + '&studyPath=&studyPathText=&startDatepicker=&endDatepicker=',
    })
    await send('/classSearch/resetDataForm', { method: 'POST' })
  }
  // كل الدكاترة بالشعبة (الأساسي أول)، مثل «هند صالح، هند محمد».
  const nameOf = (list) => {
    const names = [...new Set([...list].sort((a, b) => (b.primaryIndicator ? 1 : 0) - (a.primaryIndicator ? 1 : 0)).map((f) => f.displayName).filter(Boolean))]
    return names.length ? names.join('، ') : null
  }
  const meeting = (m) => ({
    type: m.meetingType, b: m.beginTime, e: m.endTime,
    days: DAYS.map((d, i) => (m[d] ? i : -1)).filter((i) => i >= 0),
    room: m.room, start: m.startDate,
  })
  const slim = (d) => ({
    crn: d.courseReferenceNumber, subject: d.subject, number: d.courseNumber, s: d.sequenceNumber,
    campus: d.campusDescription, seats: d.seatsAvailable, max: d.maximumEnrollment, title: d.courseTitle,
    t: nameOf(d.faculty || []), meetings: (d.meetingsFaculty || []).map((f) => meeting(f.meetingTime)),
  })

  try {
    for (const [i, q] of queries.entries()) {
      const id = q.s || 'n' + q.n
      if (st.done.includes(id)) continue
      say(`⏳ نسحب الشعب… ${i + 1} من ${queries.length}. خل الصفحة مفتوحة.`)
      await chooseTerm()
      // نرتب برقم الشعبة (ما يتكرر)، عشان ما تضيع شعب بين الصفحات. ونعد اللي وصلنا ونقارنه بالعدد الكلي.
      const seen = new Set()
      for (let off = 0, total = 1; off < total; ) {
        const p = new URLSearchParams({ txt_term: term, pageOffset: off, pageMaxSize: 500, sortColumn: 'courseReferenceNumber', sortDirection: 'asc' })
        if (q.s) p.set('txt_subject', q.s)
        if (q.n) p.set('txt_courseNumber', q.n)
        const j = await getJson('/searchResults/searchResults?' + p)
        if (!Array.isArray(j.data) && j.totalCount !== 0) throw new Expired()
        total = j.totalCount || 0
        seen.total = total
        for (const d of j.data || []) {
          seen.add(d.courseReferenceNumber)
          if (keep(d)) st.rows[d.courseReferenceNumber] = slim(d)
        }
        await sleep(700)
        if (!j.data || j.data.length === 0) break
        off += j.data.length
      }
      if (seen.size < seen.total) st.short.push(`${id}: ${seen.size}/${seen.total}`)
      st.done.push(id)
      save()
    }

    // صفحة البحث ترجّع بعض الشعب بدون اسم الدكتور، فنسأل عنها وحدة وحدة.
    const need = Object.values(st.rows).filter((r) => !r.t && !(r.crn in st.fac))
    for (const [i, r] of need.entries()) {
      if (i % 10 === 0) say(`⏳ نجيب أسماء الدكاترة… ${i + 1} من ${need.length}. خل الصفحة مفتوحة.`)
      const j = await getJson(`/searchResults/getFacultyMeetingTimes?term=${term}&courseReferenceNumber=${r.crn}`)
      st.fac[r.crn] = nameOf((j.fmt || []).flatMap((f) => f.faculty || []))
      if (i % 20 === 0) save()
      await sleep(250)
    }

    const rows = Object.values(st.rows).map((r) => ({ ...r, t: r.t || st.fac[r.crn] || null }))
    if (rows.length === 0) throw new Error('ما لقينا ولا شعبة. تأكد من رمز الترم')
    const file = `ssb-sections-${term}.json`
    const blob = new Blob([JSON.stringify({ term, exportedAt: new Date().toISOString(), short: st.short, rows })], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file
    document.body.appendChild(a)
    a.click()
    a.remove()
    localStorage.removeItem(KEY)
    say(`${st.short.length ? '⚠️ فيه شعب ما وصلت (' + st.short.join('، ') + ').' : '✅ العدد كامل.'} خلصنا: ${rows.length} شعبة. نزل الملف «${file}» في التنزيلات. أرسله لـClaude.`)
  } catch (error) {
    save()
    say(error instanceof Expired
      ? '⚠️ انتهت جلسة الخدمات الذاتية. سجّل دخولك، وافتح «تصفح الشعب»، واضغط الزر مرة ثانية: بيكمل من وين وقف.'
      : '⚠️ صار خطأ: ' + error.message + '. اضغط الزر مرة ثانية: بيكمل من وين وقف.')
  } finally {
    window.__ershodaniExport = false
  }
})()
