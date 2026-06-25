import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Layout from './components/Layout/Layout';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import StudentProfilePage from './pages/StudentProfilePage';
import AlertsPage from './pages/AlertsPage';
import InterventionsPage from './pages/InterventionsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import PeerGroupsPage from './pages/PeerGroupsPage';
import ReportsPage from './pages/ReportsPage';
import DataUploadPage from './pages/DataUploadPage';
import ModelTrainingPage from './pages/ModelTrainingPage';
import MeetingsPage from './pages/MeetingsPage';
import MessagesPage from './pages/MessagesPage';
import UserManagementPage from './pages/UserManagementPage';
import SettingsPage from './pages/SettingsPage';

// Protected Route wrapper
const Protected: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/students/:id" element={<StudentProfilePage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/interventions" element={<InterventionsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/peer-groups" element={<PeerGroupsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/upload" element={<DataUploadPage />} />
        
        {/* Core Redesigned Pages */}
        <Route path="/meetings" element={<MeetingsPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/settings" element={<SettingsPage />} />

        {/* Student Portal Sub-Routes */}
        <Route path="/profile" element={<StudentProfilePage />} />
        <Route path="/progress" element={<StudentProfilePage />} />
        <Route path="/attendance" element={<StudentProfilePage />} />
        <Route path="/assessments" element={<StudentProfilePage />} />
        <Route path="/recommendations" element={<StudentProfilePage />} />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
};

export default App;
