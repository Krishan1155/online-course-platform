import { useState } from 'react';
import {
  Link,
  useNavigate,
  useLocation,
} from 'react-router-dom';

import { useAuth } from '../../context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';

import Alert from '../../components/Alert';
import LoadingSpinner from '../../components/LoadingSpinner';

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';


// ---> User-friendly login error messages

const getLoginError = (err, isGoogle = false) => {

  const status = err.response?.status;

  if (!err.response) {

    if (err.request) {
      return 'Unable to connect. Please check your internet connection and try again.';
    }

    return 'Something went wrong. Please try again.';
  }

  switch (status) {

    case 400:
      return isGoogle
        ? 'Google sign-in failed. Please try again.'
        : 'Please enter a valid email and password.';

    case 401:
      return isGoogle
        ? 'Google sign-in failed. Please try again.'
        : 'Invalid email or password.';

    case 403:
      return isGoogle
        ? 'Google sign-in is unavailable for this account.'
        : 'Please verify your email before logging in.';

    case 429:
      return 'Too many login attempts. Please try again later.';

    default:
      return 'Something went wrong. Please try again later.';
  }
};


const Login = () => {

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, googleLogin } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const successMessage = location.state?.message;


  // ---> Normal Email and Password Login

 const handleSubmit = async (e) => {
  e.preventDefault();
  setError('');
  setLoading(true);

  try {
    const userData = await login(email, password);

    navigate(userData.role === 'admin' ? '/admin' : '/');

  } catch (err) {
  setError(
    err.response?.data?.message ||
    'Something went wrong. Please try again.'
  );
}finally {
    setLoading(false);
  }
};


  // ---> Google Login

  const handleGoogleSuccess = async (credentialResponse) => {

    if (loading) return;

    setError('');

    if (!credentialResponse?.credential) {
      setError('Google sign-in failed. Please try again.');
      return;
    }

    setLoading(true);

    try {

      const userData = await googleLogin(
        credentialResponse.credential
      );

      navigate(
        userData.role === 'admin' ? '/admin' : '/',
        { replace: true }
      );

    } catch (err) {

      setError(getLoginError(err, true));

    } finally {

      setLoading(false);

    }
  };


  return (

    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center px-4 py-12">

      <div className="w-full max-w-md">

        <div className="card">

          {/* Heading */}

          <h1 className="mb-2 text-2xl font-bold text-gray-900">
            Welcome back
          </h1>

          <p className="mb-6 text-sm text-gray-500">
            Sign in to continue learning
          </p>


          {/* Success and Error Messages */}

          <Alert
            type="success"
            message={successMessage}
          />

          <Alert
            type="error"
            message={error}
            onClose={() => setError('')}
          />


          {/* Login Form */}

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
            aria-busy={loading}
          >

            {/* Email Input */}

            <div>

              <label
                htmlFor="email"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Email
              </label>

              <div className="group relative">

                <Mail
                  size={20}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-600"
                />

                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  disabled={loading}
                  className="input-field pl-11"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="Email address"
                />

              </div>

            </div>


            {/* Password Input */}

            <div>

              <label
                htmlFor="password"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Password
              </label>

              <div className="group relative">

                <Lock
                  size={20}
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-600"
                />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  disabled={loading}
                  className="input-field pl-11 pr-11"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Password"
                />


                {/* Show / Hide Password */}

                {password.length > 0 && (

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label={
                      showPassword
                        ? 'Hide password'
                        : 'Show password'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                  >

                    {showPassword ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}

                  </button>

                )}

              </div>

            </div>


            {/* Forgot Password */}

            <div className="text-right">

              <Link
                to="/forgot-password"
                className="text-sm text-primary-600 hover:underline"
              >
                Forgot password?
              </Link>

            </div>


            {/* Login Button */}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-70"
            >

              {loading ? (

                <span className="flex items-center justify-center gap-2">

                  <LoadingSpinner size="sm" />

                  Signing in...

                </span>

              ) : (

                'Login'

              )}

            </button>

          </form>


          {/* Divider */}

          <div className="my-5 flex items-center gap-3">

            <div className="h-px flex-1 bg-gray-200" />

            <span className="text-sm text-gray-400">
              OR
            </span>

            <div className="h-px flex-1 bg-gray-200" />

          </div>


          {/* Google Login */}

          <div
            className={`flex justify-center ${
              loading
                ? 'pointer-events-none opacity-60'
                : ''
            }`}
          >

            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() =>
                setError(
                  'Google sign-in failed. Please try again.'
                )
              }
              useOneTap={false}
              text="signin_with"
            />

          </div>


          {/* Register Link */}

          <p className="mt-6 text-center text-sm text-gray-500">

            Don&apos;t have an account?{' '}

            <Link
              to="/register"
              className="font-medium text-primary-600 hover:underline"
            >
              Sign up
            </Link>

          </p>

        </div>

      </div>

    </div>

  );
};

export default Login;