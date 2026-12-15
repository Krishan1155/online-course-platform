import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import AdminLayout from './layouts/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Courses from './pages/student/Courses';
import CourseDetail from './pages/student/CourseDetail';
import MyCourses from './pages/student/MyCourses';
import Learn from './pages/student/Learn';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import VerifyEmail from './pages/auth/VerifyEmail';

import AdminDashboard from './pages/admin/Dashboard';
import AdminCourses from './pages/admin/ManageCourses';
import CreateCourse from './pages/admin/CreateCourse';
import EditCourse from './pages/admin/EditCourse';
import AdminUsers from './pages/admin/Users';
import AdminEnrollments from './pages/admin/Enrollments';
import AdminRevenue from './pages/admin/Revenue';

import FailedCleanupJobs from './pages/admin/FailedCleanupJobs';
import { CleanupJobProvider } from './context/CleanupJobContext';

import ProfileLayout from './layouts/ProfileLayout';
import EditProfile from './pages/profile/EditProfile';
import AccountSecurity from './pages/profile/AccountSecurity';

import { ShoppingProvider } from './context/ShoppingContext';

import ShoppingCart from './pages/student/ShoppingCart';

function App() {
  return (
    <ShoppingProvider>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:id" element={<CourseDetail />} />

          {/* Shopping Cart - Public Route */}
          <Route path="/cart" element={<ShoppingCart />} />


          <Route
            path="/my-courses"
            element={
              <ProtectedRoute>
                <MyCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learn/:courseId"
            element={
              <ProtectedRoute>
                <Learn />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />

          {/* Profile and Account Security */}

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfileLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={<Navigate to="edit" replace />}
            />

            <Route
              path="edit"
              element={<EditProfile />}
            />

            <Route
              path="account"
              element={<AccountSecurity />}
            />
          </Route>
        </Route>


        {/* This ensures polling runs only inside the authenticated admin panel, not when students or unauthenticated visitors browse your website. */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <CleanupJobProvider>
                <AdminLayout />
              </CleanupJobProvider>
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="courses/create" element={<CreateCourse />} />
          <Route path="courses/edit/:id" element={<EditCourse />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="enrollments" element={<AdminEnrollments />} />
          <Route path="revenue" element={<AdminRevenue />} />
          <Route path="cleanup-jobs" element={<FailedCleanupJobs />} />
        </Route>
      </Routes>
    </ShoppingProvider>
  );
}

export default App;
