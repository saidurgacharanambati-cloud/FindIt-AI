import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'

const HomePage = lazy(() => import('./pages/HomePage'))
const ExplorePage = lazy(() => import('./pages/ExplorePage'))
const CampusMapPage = lazy(() => import('./pages/CampusMapPage'))
const ReportItemPage = lazy(() => import('./pages/ReportItemPage'))
const ItemDetailPage = lazy(() => import('./pages/ItemDetailPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AuthPage = lazy(() => import('./pages/AuthPage'))

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-slate-400">
      Loading page...
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
          <Navbar />
          <main className="flex-1">
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/map" element={<CampusMapPage />} />
                <Route
                  path="/report"
                  element={
                    <ProtectedRoute>
                      <ReportItemPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/items/:id" element={<ItemDetailPage />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
