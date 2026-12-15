import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Analytics } from '@vercel/analytics/react'
import { StudentProvider } from './features/courses/StudentContext.jsx'
import RequireRecord from './features/courses/RequireRecord.jsx'
import UploadScreen from './features/courses/UploadScreen.jsx'
import ConfirmScreen from './features/courses/ConfirmScreen.jsx'
import CurrentTermScreen from './features/courses/CurrentTermScreen.jsx'
import PlanScreen from './features/courses/PlanScreen.jsx'
import LockedSheet from './features/courses/LockedSheet.jsx'
import ElectivesScreen from './features/courses/ElectivesScreen.jsx'
import GpaScreen from './features/gpa/GpaScreen.jsx'
import ScheduleScreen from './features/schedule/ScheduleScreen.jsx'
import SectionsScreen from './features/schedule/SectionsScreen.jsx'
import HomeScreen from './features/home/HomeScreen.jsx'
import StatesScreen from './features/dev/StatesScreen.jsx'
import PrivacyScreen from './features/privacy/PrivacyScreen.jsx'
import WelcomeScreen from './features/welcome/WelcomeScreen.jsx'
import { Credit } from './components/Credit.jsx'

// Routes = كل رابط وش الشاشة اللي يعرضها. زر الرجوع في الجوال يشتغل لأن كل شاشة لها رابط.
// ما فيه دخول: كل شي محفوظ في جهاز الطالب. «/» يوديه للرئيسية، ولو ما رفع ملفاته يروح للرفع (أو الترحيب أول مرة).
export default function App() {
  return (
    <BrowserRouter>
      <StudentProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/privacy" element={<PrivacyScreen />} />
          <Route path="/welcome" element={<WelcomeScreen />} />
          <Route path="/upload" element={<UploadScreen />} />
          {/* يرتب جدوله بدون ما يرفع ملفاته */}
          <Route path="/schedule/free" element={<ScheduleScreen free />} />
          {/* صفحة التجربة: على جهازك بس (npm run dev)، ما تطلع في الموقع المنشور. */}
          {import.meta.env.DEV && <Route path="/states" element={<StatesScreen />} />}
          {/* هذي تحتاج إن الطالب رفع ملفاته */}
          <Route element={<RequireRecord />}>
            <Route path="/home" element={<HomeScreen />} />
            <Route path="/confirm" element={<ConfirmScreen />} />
            <Route path="/current" element={<CurrentTermScreen />} />
            <Route path="/plan" element={<PlanScreen />}>
              <Route path="locked/:code" element={<LockedSheet />} />
            </Route>
            <Route path="/electives" element={<ElectivesScreen />} />
            <Route path="/gpa" element={<GpaScreen />} />
            <Route path="/schedule" element={<ScheduleScreen />} />
            <Route path="/sections" element={<SectionsScreen />} />
          </Route>
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
        <Credit />
        {/* عدّاد زوار Vercel: كم زيارة وأي صفحة بس، بدون ما يعرف مين الطالب ولا يشوف مواده. */}
        <Analytics />
      </StudentProvider>
    </BrowserRouter>
  )
}
