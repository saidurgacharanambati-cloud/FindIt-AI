import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminRoute from './components/AdminRoute'
import AppShell from './components/AppShell'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'

const HomePage = lazy(() => import('./pages/HomePage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'))

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ExplorePage = lazy(() => import('./pages/ExplorePage'))
const CampusMapPage = lazy(() => import('./pages/CampusMapPage'))
const ReportItemPage = lazy(() => import('./pages/ReportItemPage'))
const MyReportsPage = lazy(() => import('./pages/MyReportsPage'))
const AiMatchesPage = lazy(() => import('./pages/AiMatchesPage'))
const ClaimsPage = lazy(() => import('./pages/ClaimsPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ItemDetailPage = lazy(() => import('./pages/ItemDetailPage'))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm text-slate-500 dark:text-slate-400">
      Loading FindIt AI...
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                {/* Public Marketing & Legal Pages */}
                <Route path="/" element={<HomePage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />

                {/* Dedicated Authentication Flows */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/auth/callback" element={<AuthCallbackPage />} />
                <Route path="/auth" element={<Navigate to="/login" replace />} />

                {/* Authenticated Application Workspace */}
                <Route
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/map" element={<CampusMapPage />} />
                  <Route path="/report" element={<ReportItemPage />} />
                  <Route path="/my-reports" element={<MyReportsPage />} />
                  <Route path="/ai-matches" element={<AiMatchesPage />} />
                  <Route path="/claims" element={<ClaimsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/items/:id" element={<ItemDetailPage />} />
                  <Route
                    path="/admin"
                    element={
                      <AdminRoute>
                        <AdminDashboardPage />
                      </AdminRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
