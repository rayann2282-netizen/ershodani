// يبني صفحة «زر صدّر الشعب» (docs/export-sections.html) من bookmarklet.js ومواد الخطة.
// شغّله لو تغيّرت مواد الخطة أو الترم: npm run sections:page
import fs from 'node:fs'
import { COURSES } from '../../src/data/studyPlan.js'

const here = new URL('.', import.meta.url)
const sections = JSON.parse(fs.readFileSync(new URL('../../src/data/sections-144820.json', here), 'utf8'))
const codes = Object.keys(COURSES).filter((c) => !c.endsWith(' 1001'))

// نشيل التعليقات أول، بعدين نعبّي القوائم (التعليق اللي فوق فيه نفس الأسماء).
const code = fs.readFileSync(new URL('bookmarklet.js', here), 'utf8')
  .split('\n')
  .filter((line) => !line.trim().startsWith('//'))
  .map((line) => line.replace(/\s+\/\/ .*$/, '').trim())
  .filter(Boolean)
  .join('\n')
  .replaceAll('__CODES__', JSON.stringify(codes))
  .replaceAll('__TERM__', sections.term)
if (/__(CODES|TERM)__/.test(code)) throw new Error('بقى اسم ما تعبّى في الزر')
const href = 'javascript:' + encodeURIComponent(code)
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>زر «صدّر الشعب» — ارشدني</title>
<style>
  body { font: 18px/1.8 system-ui, sans-serif; max-width: 720px; margin: 32px auto; padding: 0 20px; color: #13232b; }
  h1 { font-size: 28px; }
  .btn { display: inline-block; padding: 14px 22px; border-radius: 12px; background: #0f2f3a; color: #fff; text-decoration: none; font-weight: 700; cursor: grab; }
  .note { background: #eef6f8; border-radius: 12px; padding: 12px 16px; }
  li { margin-block-end: 10px; }
  kbd { background: #eee; border-radius: 6px; padding: 2px 6px; font-family: monospace; direction: ltr; display: inline-block; }
  textarea { width: 100%; height: 90px; direction: ltr; font: 12px monospace; }
</style>
</head>
<body>
<h1>زر «صدّر الشعب»</h1>
<p>يسحب شعب الترم من الخدمات الذاتية (المقاعد، الدكاترة، الأوقات، الاختبارات) وينزّلها ملف واحد ترسله لـClaude. يشتغل في متصفحك وأنت مسجّل دخول، وما يرسل شي لأي مكان.</p>

<h2>١. ركّبه (مرة وحدة بس)</h2>
<ol>
  <li>افتح هالصفحة في <b>Chrome على اللابتوب</b>.</li>
  <li>طلّع شريط المفضّلة: اضغط <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd>.</li>
  <li><b>اسحب</b> الزر هذا بالماوس وحطه في شريط المفضّلة:<br><br>
    <a class="btn" href="${escape(href)}">📥 صدّر الشعب</a><br><br>
    (لو ضغطته هنا ما يسوي شي. لازم تسحبه للشريط.)</li>
</ol>

<h2>٢. استخدمه (كل ما تبي تحدّث)</h2>
<ol>
  <li>ادخل الخدمات الذاتية وسجّل دخولك.</li>
  <li>افتح «التسجيل» ← «تصفح الشعب».</li>
  <li>اضغط «📥 صدّر الشعب» من شريط المفضّلة.</li>
  <li>يسألك عن رمز الترم: الرقم المكتوب جاهز (${sections.term}) هو الترم الجاي. اضغط OK.</li>
  <li>يطلع لك مربع فوق الصفحة يقول وين وصل. <b>خل الصفحة مفتوحة</b> (دقيقتين لخمس دقايق).</li>
  <li>لما يخلص، ينزل ملف اسمه <kbd>ssb-sections-${sections.term}.json</kbd> في التنزيلات. أرسله لـClaude.</li>
</ol>
<p class="note">لو انتهت الجلسة في النص: سجّل دخولك مرة ثانية، وافتح «تصفح الشعب»، واضغط الزر. بيكمل من وين وقف.</p>

<h2>ما قدرت تسحبه؟</h2>
<p>انسخ الكود هذا، وفي Chrome اضغط على شريط المفضّلة بالزر اليمين ← «إضافة صفحة»، واكتب الاسم «صدّر الشعب»، والصق الكود مكان الرابط (URL).</p>
<textarea readonly onclick="this.select()">${escape(href)}</textarea>
</body>
</html>
`
fs.writeFileSync(new URL('../../../docs/export-sections.html', here), html)
console.log('docs/export-sections.html:', codes.length, 'plan courses,', href.length, 'chars')
