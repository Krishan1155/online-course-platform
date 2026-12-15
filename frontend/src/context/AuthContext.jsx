import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';

import api from '../api/axios';
import i18n from 'i18next';

const AuthContext = createContext(null);

// Supported website languages
const supportedLanguages = ['en', 'hi', 'fr'];

// Synchronize user's preferred language
const syncUserLanguage = async (language) => {
  const preferredLanguage = supportedLanguages.includes(language)
    ? language
    : 'en';

  try {
    if (i18n.resolvedLanguage !== preferredLanguage) {
      await i18n.changeLanguage(preferredLanguage);
    }
  } catch (error) {
    console.error('Language synchronization failed:', error);
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load authenticated user
  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('token');

    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');

      setUser(data.data);

      // Restore saved language preference
      await syncUserLanguage(data.data.preferredLanguage);

    } catch {
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load user and listen for logout events
  useEffect(() => {
    loadUser();

    const handleAuthLogout = () => {
      localStorage.removeItem('token');
      setUser(null);
    };

    window.addEventListener('auth:logout', handleAuthLogout);

    return () => {
      window.removeEventListener(
        'auth:logout',
        handleAuthLogout
      );
    };
  }, [loadUser]);

  // Normal login
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
    });

    localStorage.setItem('token', data.data.token);

    setUser({
      _id: data.data._id,
      name: data.data.name,
      email: data.data.email,
      role: data.data.role,
      isVerified: data.data.isVerified,
      preferredLanguage: data.data.preferredLanguage || 'en',
      hasPassword: data.data.hasPassword,
    });

    // Apply user's saved language
    await syncUserLanguage(data.data.preferredLanguage);

    return data.data;
  };

  // Google login
  const googleLogin = async (credential) => {
    const { data } = await api.post('/auth/google', {
      credential,
    });

    localStorage.setItem('token', data.data.token);

    setUser({
      _id: data.data._id,
      name: data.data.name,
      email: data.data.email,
      role: data.data.role,
      isVerified: data.data.isVerified,
      preferredLanguage: data.data.preferredLanguage || 'en',
      hasPassword: data.data.hasPassword,
    });

    // Apply user's saved language
    await syncUserLanguage(data.data.preferredLanguage);

    return data.data;
  };

  // Register
  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', {
      name,
      email,
      password,
    });

    return data;
  };

  // Logout
  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('token');
      setUser(null);
    }
  };

  // Update user information without refreshing
  const updateUser = (userData) => {
    setUser((prev) =>
      prev ? { ...prev, ...userData } : prev
    );
  };

  // Set token after email verification
  const setToken = (token) => {
    localStorage.setItem('token', token);
    return loadUser();
  };

  const value = {
    user,
    loading,
    login,
    googleLogin,
    register,
    logout,
    updateUser,
    setToken,
    loadUser,

    isAuthenticated: !!user,

    isAdmin: user?.role === 'admin',

    isStudent: user?.role === 'student',

    // Learning and shopping permissions
    canLearn: ['student', 'admin'].includes(user?.role),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within AuthProvider'
    );
  }

  return context;
};

export default AuthContext;