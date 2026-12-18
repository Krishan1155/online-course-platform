import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import api from '../../api/axios';
import Skeleton from 'react-loading-skeleton';
import { formatPrice } from '../../utils/helpers';
// ---> Get Purchased Courses
const getPurchasedCourses = (payment) => {
  // New payment architecture
  if (payment.items?.length > 0) {
    return payment.items.map((item) => ({
      title: item.title || item.course?.title || 'Unavailable course',
      amount: item.amountInPaise / 100,
    }));
  }
  // Support old single-course payments
  return [
    {
      title: payment.course?.title || 'Unavailable course',
      amount: payment.amount,
    },
  ];
};


// ---> Enrollment Fulfillment Status
const getFulfillmentStatus = (status) => {
  switch (status) {
    case 'completed':
      return {
        label: 'Enrollment completed',
        color: 'bg-green-100 text-green-700',
      };
    case 'pending':
      return {
        label: 'Enrollment pending',
        color: 'bg-yellow-100 text-yellow-700',
      };
    case 'failed':
      return {
        label: 'Enrollment failed',
        color: 'bg-red-100 text-red-700',
      };
    case 'requires_review':
      return {
        label: 'Requires review',
        color: 'bg-orange-100 text-orange-700',
      };
    default:
      return {
        label: 'Enrollment status unknown',
        color: 'bg-gray-100 text-gray-600',
      };
  }
};
// ---> Admin Revenue Component
const AdminRevenue = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  // ---> Fetch Revenue Data
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const fetchRevenue = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get('/payments/admin/revenue', {
          params: { view: 'report' },
          signal: controller.signal,
        });
        if (!active) return;
        if (!Array.isArray(data.data?.months))
          throw Error('Update the admin payment controller first.');
        setStats(data.data);
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load revenue data');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchRevenue();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [page, setPage] = useState(1);
  const size = 10;

  const [history, setHistory] = useState(null);
  const [busy, setBusy] = useState(true);
  const [issue, setIssue] = useState('');
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const period = day || [year, month].filter(Boolean).join('-');
  const filterKey = JSON.stringify([period, type, status, query, size]);
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) {
    setPage(1);
    setLastKey(filterKey);
  }
  useEffect(() => {
    const c = new AbortController();
    setBusy(true);
    setIssue('');
    api
      .get('/payments/admin/all', {
        signal: c.signal,
        params: { page, limit: size, period, type, status, search: query },
      })
      .then(({ data }) => {
        if (c.signal.aborted) return;
        if (!Array.isArray(data.data?.rows)) throw Error('Invalid response');
        setHistory(data.data);
      })
      .catch(() => {
        if (!c.signal.aborted) setIssue('Could not load transaction history.');
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy(false);
      });
    return () => c.abort();
  }, [retry, page, size, period, type, status, query]);
  const monthly = stats?.months ?? [];
  const byMonth = new Map(monthly.map((row) => [row._id, row]));

  const historyRef = useRef(null);
  const [chartYear, setChartYear] = useState('');
  const years = [
    ...new Set(
      [...byMonth.keys()]
        .filter(Boolean)
        .map((k) => k.slice(0, 4))
        .concat(
          year || [],
          chartYear || [],
          iso({ paidAt: new Date() }).slice(0, 4),
        ),
    ),
  ]
    .sort()
    .reverse();
  const annual = [];
  const last = new Date();
  const base = chartYear
    ? Number(chartYear) * 12 + 11
    : Number(iso({ paidAt: last }).slice(0, 4)) * 12 +
      Number(iso({ paidAt: last }).slice(5, 7)) -
      1;
  for (let i = 0; i < 12; i++) {
    const y = Math.floor((base - i) / 12),
      m = ((base - i) % 12) + 1;
    const entry = byMonth.get(y + '-' + pad(m));
    annual.push({
      _id: { year: y, month: m },
      count: entry?.count ?? 0,
      revenue: (entry?.paise ?? 0) / 100,
    });
  }
  const peak = Math.max(1, ...annual.map((m) => Number(m.count) || 0));

  const selected = month ? byMonth.get(year + '-' + month) : null;
  const input =
    'min-w-0 rounded-md border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 focus:ring-2 focus:ring-indigo-300';
  const panel =
    'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white';
  const list =
    'max-h-[55vh] overflow-y-auto divide-y divide-slate-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400';
  const initial = loading && !stats;
  function reset() {
    setYear('');
    setMonth('');
    setDay('');
    setSearch('');
    setQuery('');
    setPage(1);
    setStatus('');
    setType('');
  }

  const total = history?.total ?? 0;
  const pages = history?.pages ?? 1;
  const current = history?.page ?? 1;
  const offset = (current - 1) * size;
  const rows = history?.rows ?? [];
  return (
    <div className="space-y-4 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">
          Revenue &amp; transactions
        </h2>
      </div>
      {error && (
        <div role="alert" className="text-sm text-red-700">
          {error}{' '}
          <button className={input} onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}
      {(stats || initial) && (
        <>
          <dl
            aria-label="All-time totals"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[
              ['All-time revenue', formatPrice(stats?.totalRevenue ?? 0)],
              ['Transactions', stats?.totalTransactions],
              ['Enrollments', stats?.totalEnrollments],
              ['Courses', stats?.totalCourses],
            ].map(([key, value]) => (
              <div
                key={key}
                className={
                  'min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm'
                }
              >
                <dt className="text-xs font-medium text-slate-500">{key}</dt>
                <dd className="mt-2 break-words text-2xl font-semibold tabular-nums">
                  {initial ? <Skeleton width="60%" /> : (value ?? 0)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Transactions by month</h3>

                <select
                  aria-label="Chart year"
                  className={input}
                  value={chartYear}
                  onChange={(e) => setChartYear(e.target.value)}
                >
                  <option value="">Last 12 months</option>
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>
              {initial ? (
                <Skeleton height={110} />
              ) : annual.length ? (
                <div className="mt-3 flex gap-2 overflow-x-auto">
                  {[...annual].reverse().map((m) => {
                    const y = String(m._id.year),
                      n = pad(m._id.month),
                      active = year === y && month === n;
                    const label = new Date(+y, +n - 1, 1).toLocaleDateString(
                      'en-IN',
                      { month: 'short', year: '2-digit' },
                    );
                    return (
                      <button
                        key={y + n}
                        aria-pressed={active}
                        title={
                          label +
                          ' · ' +
                          m.count +
                          ' transactions · ' +
                          formatPrice(m.revenue)
                        }
                        onClick={() => {
                          setYear(y);
                          setMonth(n);
                          setDay('');

                          setPage(1);
                          historyRef.current?.scrollIntoView({
                            block: 'start',
                            behavior: 'auto',
                          });
                        }}
                        className={
                          'min-w-[60px] flex-1 rounded-md py-2 text-xs hover:bg-slate-50 ' +
                          (active
                            ? 'bg-indigo-50 text-indigo-800'
                            : 'text-slate-600')
                        }
                      >
                        <span className="flex h-20 flex-col items-center justify-end border-b border-slate-200">
                          <span className="mb-1 font-semibold">{m.count}</span>
                          <span
                            className={
                              'w-8 rounded-t ' +
                              (active ? 'bg-indigo-700' : 'bg-indigo-500')
                            }
                            style={{
                              height: (Math.max(0, m.count) / peak) * 56 + 'px',
                            }}
                          />
                        </span>
                        <span className="mt-2 block">{label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-4 text-sm">No monthly data available.</p>
              )}
            </section>

            <section className={panel + ' scroll-mt-3'} ref={historyRef}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3">
                <h3 className="font-semibold">Payment history</h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span aria-live="polite" className="mr-1 text-slate-500">
                    {busy
                      ? 'Loading…'
                      : issue
                        ? ''
                        : total
                          ? offset +
                            1 +
                            '–' +
                            Math.min(offset + size, total) +
                            ' of ' +
                            total +
                            ' · IST'
                          : '0 payments'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-b p-3">
                <label className="relative min-w-0 flex-[2_1_11rem]">
                  <Search
                    size={14}
                    className="absolute left-3 top-2.5 text-slate-400"
                  />
                  <input
                    type="search"
                    maxLength={100}
                    aria-label="Search payments"
                    className={input + ' w-full pl-8'}
                    value={search}
                    placeholder="Name or email"
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Year"
                  className={input}
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    setMonth('');
                    setDay('');
                  }}
                >
                  <option value="">All years</option>
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
                <select
                  aria-label="Month"
                  className={input}
                  disabled={!year}
                  value={month}
                  onChange={(e) => {
                    setMonth(e.target.value);
                    setDay('');
                  }}
                >
                  <option value="">All months</option>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={pad(i + 1)}>
                      {new Date(2000, i, 1).toLocaleString('en-IN', {
                        month: 'long',
                      })}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Transaction date"
                  className={input}
                  type="date"
                  value={day}
                  onChange={(e) => {
                    const d = e.target.value;
                    setDay(d);
                    if (d) {
                      setYear(d.slice(0, 4));
                      setMonth(d.slice(5, 7));
                    }
                  }}
                />
                <select
                  aria-label="Enrollment status"
                  className={input + ' grow'}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="">All statuses</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="requires_review">Requires review</option>
                </select>
                <select
                  aria-label="Purchase type"
                  className={input + ' grow'}
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option value="">All types</option>
                  <option>Cart</option>
                  <option>Single</option>
                </select>
                <button
                  className="px-2 text-xs font-semibold text-indigo-700"
                  onClick={reset}
                >
                  Reset
                </button>
              </div>

              {selected && (
                <p className="border-b bg-slate-50 px-4 py-2 text-xs">
                  Full month · {formatPrice(selected.paise / 100)} ·{' '}
                  {selected.count} paid transactions
                </p>
              )}
              <div
                role="region"
                aria-label="Payment history"
                tabIndex={0}
                key={JSON.stringify([
                  year,
                  month,
                  day,
                  query,
                  status,
                  type,
                  page,
                  size,
                ])}
                className={list}
              >
                <div
                  className={
                    grid +
                    ' sticky top-0 z-10 hidden bg-slate-50 py-2 text-xs font-medium text-slate-500 lg:grid'
                  }
                >
                  <span>Student</span>
                  <span>Date</span>
                  <span>Type</span>
                  <span>Enrollment</span>
                  <span className="text-right">Amount</span>
                </div>

                {issue ? (
                  <p role="alert" className="p-4">
                    {issue}{' '}
                    <button onClick={() => setRetry((k) => k + 1)}>
                      Retry
                    </button>
                  </p>
                ) : busy ? (
                  <Rows />
                ) : rows.length ? (
                  rows.map((p) => <PaymentRow key={p._id} payment={p} />)
                ) : (
                  <p className="p-5 text-sm">
                    No paid transactions match these filters.
                  </p>
                )}
                {!busy && !issue && pages > 1 && (
                  <nav
                    aria-label="Payment pages"
                    className="flex items-center justify-center gap-4 border-t border-slate-200 bg-white px-4 py-3 text-sm"
                  >
                    <button
                      className={
                        input +
                        ' hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed'
                      }
                      disabled={busy || !!issue || current === 1}
                      onClick={() => setPage(current - 1)}
                    >
                      Previous
                    </button>

                    <span
                      aria-live="polite"
                      className="font-medium tabular-nums"
                    >
                      {current} / {pages}
                    </span>
                    <button
                      className={
                        input +
                        ' hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed'
                      }
                      disabled={busy || !!issue || current === pages}
                      onClick={() => setPage(current + 1)}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
const grid = 'gap-2 px-4 lg:grid-cols-[minmax(0,1fr)_7rem_5rem_8rem_7rem_1rem]';
const pad = (n) => String(n).padStart(2, '0');
function iso(p) {
  const date = new Date(p.paidAt || p.createdAt || NaN);
  return isNaN(date)
    ? ''
    : date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
}
function Rows() {
  return (
    <div className="p-4">
      <Skeleton count={6} height={48} className="mb-3" />
    </div>
  );
}
function purchaseType(p) {
  return p.paymentType === 'cart' || p.items?.length > 1 ? 'Cart' : 'Single';
}
function PaymentRow({ payment: p }) {
  const name = p.user?.name?.trim() || 'Unavailable user';
  const date = p.paidAt || p.createdAt;
  const amount = p.amountInPaise != null ? p.amountInPaise / 100 : p.amount;
  const fulfillment = getFulfillmentStatus(p.fulfillmentStatus);
  const courses = getPurchasedCourses(p);
  return (
    <details className="group open:bg-slate-50/70 open:shadow-[inset_3px_0_0_#4f46e5]">
      <summary
        className={
          grid +
          ' grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-center py-3 text-xs hover:bg-slate-50 [&::-webkit-details-marker]:hidden'
        }
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-slate-500">{p.user?.email}</span>
        </span>
        <span className="max-lg:col-start-1 max-lg:row-start-2">
          {date
            ? new Date(date).toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : '—'}
        </span>
        <span className="max-lg:col-start-1 max-lg:row-start-3">
          {purchaseType(p)}
        </span>
        <span
          className={
            'w-fit rounded px-2 py-1 max-lg:col-start-2 max-lg:row-start-2 ' +
            fulfillment.color
          }
          title={fulfillment.label}
        >
          {fulfillment.label
            .replace(/^Enrollment /, '')
            .replace(/^./, (c) => c.toUpperCase())}
        </span>
        <span className="break-words text-right text-sm font-semibold tabular-nums max-lg:col-start-2 max-lg:row-start-1">
          {formatPrice(amount)}
        </span>
        <ChevronDown
          size={15}
          className="-rotate-90 group-open:rotate-0 max-lg:col-start-3 max-lg:row-start-1"
        />
      </summary>
      <div className="px-3 pb-4 sm:px-5">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-sm">
          <dl className="grid gap-4 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [
                'Payment date',
                date
                  ? new Date(date).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    }) + ' IST'
                  : 'Unavailable',
              ],
              ['Enrollment', fulfillment.label],
              ['Payment ID', p.razorpayPaymentId],
              ['Order ID', p.razorpayOrderId],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="mb-1 text-xs font-medium text-slate-500">
                  {label}
                </dt>
                <dd className="break-all text-sm text-slate-900">
                  {value || 'Unavailable'}
                </dd>
              </div>
            ))}
          </dl>
          <div className="bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700">
            Purchased courses ({courses.length})
          </div>
          <ul className="divide-y divide-slate-100">
            {courses.map((course, i) => (
              <li key={i} className="flex justify-between gap-3 px-4 py-3">
                <span className="min-w-0 break-words">{course.title}</span>
                <span className="shrink-0 font-medium tabular-nums">
                  {formatPrice(course.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
export default AdminRevenue;
