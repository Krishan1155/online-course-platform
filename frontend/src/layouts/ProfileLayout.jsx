import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

const ProfileLayout = () => {
  const { user } = useAuth();
  const { t } = useTranslation();

  const userInitials = (user?.name || 'User')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  const menuItems = [
    {
      to: '/profile/edit',
      label: t('profile.profile'),
    },
    {
      to: '/profile/account',
      label: t('profile.accountSecurity'),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex min-h-[600px] flex-col border border-gray-200 bg-white md:flex-row">

        {/* Profile sidebar */}
        <aside className="w-full shrink-0 border-b border-gray-200 md:w-64 md:border-b-0 md:border-r">

          {/* User information */}
          <div className="flex flex-col items-center px-5 py-6">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-zinc-900 text-4xl font-semibold text-white">
              {userInitials}
            </div>

            <h2 className="mt-4 break-words text-center text-lg font-semibold text-gray-900">
              {user?.name}
            </h2>
          </div>

          {/* Sidebar navigation */}
          <nav
            aria-label={t('profile.profile')}
            className="pb-4"
          >
            {menuItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `block px-5 py-3 text-sm transition-colors ${
                    isActive
                      ? 'border-l-4 border-indigo-600 bg-indigo-50 font-semibold text-indigo-600'
                      : 'border-l-4 border-transparent text-gray-700 hover:bg-gray-100 hover:text-indigo-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Dynamic page content */}
        <section className="min-w-0 flex-1">
          <Outlet />
        </section>

      </div>
    </div>
  );
};

export default ProfileLayout;