import { useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Users,
  BarChart3,
  ListRestart,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCleanupJobs } from '../context/CleanupJobContext';
const links = [
  ['', 'Dashboard', LayoutDashboard],
  ['courses', 'Courses', BookOpen],
  ['users', 'Users', Users],
  ['enrollments', 'Enrollments', GraduationCap],
  ['revenue', 'Revenue', BarChart3],
  ['cleanup-jobs', 'Cleanup Jobs', ListRestart],
];
export default function AdminLayout() {
  const { user } = useAuth();
  const { failedCount, error } = useCleanupJobs();
  const drawer = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const navigation = (
    <nav aria-label="Admin navigation" className="w-60 space-y-1 py-3">
      {links.map(([path, label, Icon]) => (
        <NavLink
          key={label}
          to={path ? '/admin/' + path : '/admin'}
          end={!path}
          onClick={() => {
            setExpanded(false);
            drawer.current?.close();
          }}
          className={({ isActive }) =>
            'flex h-12 items-center pr-4 text-sm font-medium transition-colors focus-visible:outline-offset-[-3px] ' +
            (isActive
              ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#a78bfa]'
              : 'text-slate-300 hover:bg-white/5 hover:text-white')
          }
        >
          <span className="relative grid w-16 shrink-0 place-items-center">
            <Icon size={20} aria-hidden="true" />
            {path === 'cleanup-jobs' && failedCount > 0 && (
              <span
                title={
                  error
                    ? 'Failed count may be outdated'
                    : failedCount + ' failed cleanup jobs'
                }
                className="absolute -top-2 right-1 rounded-full bg-red-600 px-1 text-xs text-white"
              >
                {failedCount > 99 ? '99+' : failedCount}
              </span>
            )}
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
  const width = 'mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8';
  return (
    <div className="min-h-screen bg-slate-50 md:grid md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
      <aside
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        onFocus={(e) => {
          if (e.target.matches(':focus-visible')) setExpanded(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setExpanded(false);
        }}
        className={
          'sticky top-0 hidden h-screen overflow-x-hidden overflow-y-auto bg-[#191923] transition-[width] duration-200 motion-reduce:transition-none md:block ' +
          (expanded ? 'w-60 shadow-xl' : 'w-16')
        }
      >
        <div className="flex h-12 w-60 items-center border-b border-white/10 font-semibold text-white">
          <span className="grid w-16 place-items-center text-violet-300">
            <GraduationCap size={26} />
          </span>
          Administration
        </div>
        {navigation}
      </aside>
      <div className="min-w-0">
        <dialog
          ref={drawer}
          aria-label="Admin menu"
          onClick={(e) => {
            if (e.target === drawer.current) drawer.current.close();
          }}
          className="fixed inset-y-0 left-0 m-0 h-full max-h-none w-60 bg-[#191923] p-0 text-white backdrop:bg-black/40"
        >
          <div className="flex h-12 items-center justify-between px-4">
            Administration
            <button
              aria-label="Close menu"
              onClick={() => drawer.current.close()}
            >
              <X />
            </button>
          </div>
          {navigation}
        </dialog>
        <header className="border-b border-slate-200 bg-white">
          <div className={width + ' flex h-12 items-center gap-3 text-sm'}>
            <button
              aria-label="Open menu"
              onClick={() => drawer.current.showModal()}
              className="md:hidden"
            >
              <Menu size={20} />
            </button>
            <h1 className="font-semibold text-slate-900">Workspace</h1>
            <span className="hidden truncate border-l pl-3 text-slate-500 sm:block">
              {user?.name || 'Admin'}
            </span>
            <NavLink
              to="/"
              className="ml-auto flex shrink-0 items-center gap-2 font-medium text-slate-600 hover:text-indigo-700"
            >
              <ArrowLeft size={16} />
              Back to Site
            </NavLink>
          </div>
        </header>
        <main className={width + ' min-w-0 py-4'}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
