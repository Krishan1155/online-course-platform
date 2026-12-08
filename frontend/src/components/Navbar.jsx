import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GooeyNav from './GooeyNav';

const Navbar = () => {
  const { user, logout, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Build navigation items based on the user's role.
  const navItems = [
    { label: 'Home', href: '#', route: '/' },
    { label: 'Courses', href: '#', route: '/courses' },

    ...(isAuthenticated
      ? [{ label: 'My Courses', href: '#', route: '/my-courses' }]
      : []),

    ...(isAdmin
      ? [{ label: 'Admin', href: '#', route: '/admin' }]
      : []),
  ];

  // Keep the active pill synchronized with the current URL.
  const activeIndex = Math.max(
    0,
    navItems.findIndex(({ route }) =>
      route === '/'
        ? location.pathname === '/'
        : location.pathname === route ||
          location.pathname.startsWith(`${route}/`)
    )
  );

  // Navigate to a page or scroll to the top if already on that page.
  const handleNavigation = (index, item) => {
    if (!item?.route) return;

    if (location.pathname === item.route) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } else {
      navigate(item.route);
    }
  };

  // Handle brand and mobile links when the current page is already active.
  const handleSamePageClick = (route) => {
    if (location.pathname === route) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logout();
      setShowLogoutModal(false);
      navigate('/');
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
                    {/* Brand */}
          <Link
            to="/"
            onClick={() => handleSamePageClick('/')}
            className="group flex shrink-0 items-center gap-2.5"
          >
            {/* Custom Gradient Icon Mark */}
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-sm shadow-indigo-200 transition-transform duration-200 group-hover:scale-105">
              <svg
                xmlns="http://w3.org"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </span>

            {/* Dual-Tone Wordmark */}
            <span className="text-xl font-extrabold tracking-tight text-gray-900">
              Course<span className="text-indigo-600">Platform</span>
            </span>
          </Link>


          {/* Animated navigation */}
          <div className="hidden min-w-0 items-center justify-center md:flex">
            <GooeyNav
              items={navItems}
              activeIndex={activeIndex}
              onChange={handleNavigation}
              theme="light"
              color="#4f46e5"
              activeTextColor="#ffffff"
              size="lg"
              frame={false}
              particleCount={12}
              spread={42}
              animationTime={500}
              timeVariance={150}
              gooeyness={0.45}
              wobble={0.35}
              hoverEffect
              className="max-w-full"
            />
          </div>

          {/* Authentication controls */}
          <div className="flex shrink-0 items-center gap-3">
            {isAuthenticated ? (
              <>
                <span className="hidden text-sm font-medium text-gray-700 sm:inline">
                  Hi, {user?.name?.split(' ')[0]}
                </span>

                <button
                  type="button"
                  onClick={() => setShowLogoutModal(true)}
                  className="inline-flex items-center justify-center rounded-md border border-indigo-600 bg-white px-4 py-2 text-sm font-bold tracking-tight text-indigo-600 transition-colors hover:bg-indigo-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-lg border border-indigo-600 bg-white px-5 py-2 text-sm font-bold tracking-tight text-indigo-600 transition-all hover:bg-indigo-50"
                >
                  Log in
                </Link>

                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-lg border border-indigo-600 bg-indigo-600 px-5 py-2 text-sm font-bold tracking-tight text-white shadow-sm shadow-indigo-200 transition-all hover:border-indigo-700 hover:bg-indigo-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile navigation */}
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-3 border-t border-gray-100 px-4 py-3 md:hidden">
          {navItems.map(({ label, route }) => (
            <Link
              key={route}
              to={route}
              onClick={() => handleSamePageClick(route)}
              className={`text-sm font-medium transition-colors ${
                location.pathname === route ||
                (route !== '/' &&
                  location.pathname.startsWith(`${route}/`))
                  ? 'text-primary-600'
                  : 'text-gray-600 hover:text-primary-600'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </header>

      {/* Logout confirmation modal */}
      {showLogoutModal && isAuthenticated && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !loggingOut
            ) {
              setShowLogoutModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100">
                <svg
                  xmlns="http://w3.org"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-6 w-6 text-red-600"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10 17l5-5-5-5m5 5H3m9-9h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"
                  />
                </svg>
              </div>

              <h2
                id="logout-modal-title"
                className="text-xl font-bold text-gray-900"
              >
                Confirm Logout
              </h2>
            </div>

            <p className="mb-6 text-sm leading-6 text-gray-600">
              Are you sure you want to log out of your account?
              You will need to log in again to access your account.
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                disabled={loggingOut}
                className="rounded-md border border-gray-300 px-4 py-2 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? 'Logging out...' : 'Yes, Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
