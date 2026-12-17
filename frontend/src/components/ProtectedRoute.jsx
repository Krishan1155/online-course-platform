import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

import LoadingSpinner from './LoadingSpinner';
import { ProfileSkeleton } from './Skeletons';

const ProtectedRoute = ({ children, adminOnly = false }) => {

  const { user, loading, isAuthenticated } = useAuth();

  const location = useLocation();

  // Authentication Loading

  if (loading) {

    // Profile Skeleton

    if (
      location.pathname === '/profile' ||
      location.pathname.startsWith('/profile/')
    ) {
      return <ProfileSkeleton />;
    }

    // Other Protected Routes

    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Authentication Check

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  // Admin Authorization

  if (adminOnly && user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;