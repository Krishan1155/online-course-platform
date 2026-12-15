import { useState, useEffect, useRef } from 'react';

import {
  FiBell, FiGlobe
} from 'react-icons/fi';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

import GooeyNav from './GooeyNav';
import LanguageSwitcher from './LanguageSwitcher';

import WishlistDropdown from './shopping/WishlistDropdown';
import CartDropdown from './shopping/CartDropdown';

const Navbar = () => {
  const { t, i18n } = useTranslation();

  const currentLanguage = (
    i18n.resolvedLanguage || i18n.language || 'en'
  ).split('-')[0];

  const languageNames = {
    en: 'English',
    hi: 'हिन्दी',
    fr: 'Français',
  };

  const {
    user,
    logout,
    isAuthenticated,
    isAdmin,
    canLearn,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);


  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [showLanguageModal, setShowLanguageModal] = useState(false);

  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);

  // Build navigation items based on the user's role.
  const navItems = [
    { label: t('nav.home'), href: '#', route: '/' },
    { label: t('nav.courses'), href: '#', route: '/courses' },

    ...(isAuthenticated
      ? [{ label: t('nav.myCourses'), href: '#', route: '/my-courses' }]
      : []),

    ...(isAdmin
      ? [{ label: t('nav.admin'), href: '#', route: '/admin' }]
      : []),
  ];


  const nameParts = (user?.name?.trim() || 'User')
    .split(/\s+/);

  const userInitials = (
    nameParts.length === 1
      ? nameParts[0].slice(0, 2)
      : nameParts
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join('')
  ).toUpperCase();

  useEffect(() => {
    if (!showProfileMenu) return;

    const handleOutsideClick = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setShowProfileMenu(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShowProfileMenu(false);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showProfileMenu]);

  useEffect(() => {
    setShowProfileMenu(false);
  }, [location.pathname, isAuthenticated]);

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
        <div className="mx-auto flex w-full items-center gap-6 px-4 py-3 sm:px-6 lg:px-8">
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
          <div className="hidden min-w-0 flex-1 items-center justify-center lg:flex">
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

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/* Teach on CoursePlatform */}
            {isAuthenticated && (
              <Link
                to="/teach"
                className="mr-2 hidden whitespace-nowrap text-sm font-normal text-gray-800 transition-colors hover:text-indigo-600 xl:block"
              >
                {t('nav.teachOnPlatform')}
              </Link>
            )}

            {/* Wishlist — Students and Admins */}
            {canLearn && (
              <WishlistDropdown />
            )}

            {/* Shopping Cart - Available for everyone */}
            <CartDropdown />

            {/* Notifications */}
            {isAuthenticated && (
              <Link
                to="/notifications"
                aria-label={t('nav.notifications')}
                title={t('nav.notifications')}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-gray-800 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
              >
                <FiBell className="h-5 w-5" />
              </Link>
            )}

            {/* Authentication controls */}
            {isAuthenticated ? (
              <div
                ref={profileRef}
                className="relative"
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setShowProfileMenu(true);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === 'mouse') setShowProfileMenu(false);
                }}
              >

                {/* Profile Avatar */}
                <button
                  ref={profileButtonRef}
                  type="button"
                  aria-label="User profile"
                  aria-expanded={showProfileMenu}
                  aria-controls="profile-dropdown"
                  onClick={(event) => {
                    if (event.detail !== 0 && event.nativeEvent.pointerType === 'mouse') {
                      setShowProfileMenu(true);
                    } else {
                      setShowProfileMenu((prev) => !prev);
                    }
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white transition-colors duration-200 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {userInitials}
                </button>

                {/* Profile Dropdown */}
                {showProfileMenu && (
                  <div
                    id="profile-dropdown"
                    className="no-custom-cursor absolute right-0 top-full z-[60] w-72 max-w-[calc(100vw-2rem)] pt-3"
                  >
                    <div className="max-h-[calc(100dvh-90px)] overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                      {/* User information */}
                      <Link
                        to="/profile/edit"
                        onClick={() => setShowProfileMenu(false)}
                        className="group flex items-center gap-3 border-b border-gray-200 px-4 py-5"
                      >
                        {/* Large profile avatar */}
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-2xl font-semibold text-white">
                          {userInitials}
                        </div>

                        {/* User details */}
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-semibold text-gray-900 transition-colors duration-200 group-hover:text-indigo-600">
                            {user?.name}
                          </h3>

                          <p
                            title={user?.email}
                            className="mt-1 truncate text-xs text-gray-500"
                          >
                            {user?.email}
                          </p>
                        </div>
                      </Link>

                      {/* Learning and shopping section */}
                      <div className="border-b border-gray-200 py-2">
                        <Link
                          to="/my-courses"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.myLearning')}
                        </Link>

                        <Link
                          to="/cart"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.myCart')}
                        </Link>

                        <Link
                          to="/my-courses?tab=wishlist"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('shopping.wishlist')}
                        </Link>

                        <Link
                          to="/teach"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.teachOnPlatform')}
                        </Link>
                      </div>

                      {/* Account section */}
                      <div className="border-b border-gray-200 py-2">
                        <Link
                          to="/profile/account"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.accountSettings')}
                        </Link>

                        <Link
                          to="/purchase-history"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.purchaseHistory')}
                        </Link>
                      </div>

                      {/* Language section */}
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          setShowLanguageModal(true);
                        }}
                        className="flex w-full items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                      >
                        <span>{t('nav.language')}</span>

                        <span className="flex items-center gap-2">
                          {languageNames[currentLanguage] || 'English'}
                          <FiGlobe className="h-4 w-4" />
                        </span>
                      </button>

                      {/* Profile section */}
                      <div className="border-b border-gray-200 py-2">
                        <Link
                          to="/profile/edit"
                          onClick={() => setShowProfileMenu(false)}
                          className="block px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.editProfile')}
                        </Link>
                      </div>

                      {/* Logout section */}
                      <div className="py-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setShowLogoutModal(true);
                          }}
                          className="block w-full px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-indigo-600"
                        >
                          {t('nav.logout')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>

                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-lg border border-indigo-600 bg-white px-5 py-2 text-sm font-bold tracking-tight text-indigo-600 transition-all hover:bg-indigo-50"
                >
                  {t('nav.login')}
                </Link>

                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-lg border border-indigo-600 bg-indigo-600 px-5 py-2 text-sm font-bold tracking-tight text-white shadow-sm shadow-indigo-200 transition-all hover:border-indigo-700 hover:bg-indigo-700"
                >
                  {t('nav.signup')}
                </Link>

                <button
                  type="button"
                  onClick={() => setShowLanguageModal(true)}
                  aria-label={t('nav.chooseLanguage')}
                  aria-haspopup="dialog"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-indigo-600 text-gray-800 transition-colors hover:bg-indigo-50"
                >
                  <FiGlobe className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile navigation */}
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-3 border-t border-gray-100 px-4 py-3 lg:hidden">
          {navItems.map(({ label, route }) => (
            <Link
              key={route}
              to={route}
              onClick={() => handleSamePageClick(route)}
              className={`text-sm font-medium transition-colors ${location.pathname === route ||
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

      {/* Shared language selection modal */}
      <LanguageSwitcher
        variant="modal"
        isOpen={showLanguageModal}
        onClose={() => setShowLanguageModal(false)}
      />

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
                {t('nav.confirmLogout')}
              </h2>
            </div>

            <p className="mb-6 text-sm leading-6 text-gray-600">
              {t('nav.logoutMessage')}
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                disabled={loggingOut}
                className="rounded-md border border-gray-300 px-4 py-2 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('nav.cancel')}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut
                  ? t('nav.loggingOut')
                  : t('nav.yesLogout')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
