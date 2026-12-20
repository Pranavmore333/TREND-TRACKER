import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ProtectedLayout from './components/ProtectedLayout';
import './index.css';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const Saved = lazy(() => import('./pages/Saved'));
const TrendDetails = lazy(() => import('./pages/TrendDetails'));
const TrendRadar = lazy(() => import('./pages/TrendRadar'));
const KeywordComparison = lazy(() => import('./pages/KeywordComparison'));
const RegionalMap = lazy(() => import('./pages/RegionalMap'));
const AIChat = lazy(() => import('./pages/AIChat'));
const ReportsModule = lazy(() => import('./pages/ReportsModule'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const UserSettings = lazy(() => import('./pages/UserSettings'));
const GoogleTrends = lazy(() => import('./pages/GoogleTrends'));
const MarketsPage = lazy(() => import('./pages/MarketsPage'));

const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
};

const PublicRoute = ({ children }) => {
  const { user } = useAuth();
  return !user ? children : <Navigate to="/dashboard" />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<div className="min-h-screen grid place-items-center text-white">Loading...</div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
            <Route path="/signup" element={<PublicRoute><SignupPage /></PublicRoute>} />

            <Route element={<ProtectedRoute><ProtectedLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/markets" element={<MarketsPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/trend/:id" element={<TrendDetails />} />
              <Route path="/trend-details/:regionName" element={<TrendDetails />} />
              <Route path="/radar" element={<TrendRadar />} />
              <Route path="/comparison" element={<KeywordComparison />} />
              <Route path="/map" element={<RegionalMap />} />
              <Route path="/ai-chat" element={<AIChat />} />
              <Route path="/reports" element={<ReportsModule />} />
              <Route path="/admin" element={<AdminPanel />} />
              <Route path="/settings" element={<UserSettings />} />
              <Route path="/google-trends" element={<GoogleTrends />} />
            </Route>
          </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  );
}

export default App;
