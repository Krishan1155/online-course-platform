import { useEffect, useState, useCallback, useRef } from 'react';

import api from '../../api/axios';
import { TableSkeleton } from '../../components/Skeletons';
import { Fragment } from 'react';
import { ChevronDown, CircleCheck } from 'lucide-react';
import { useCleanupJobs } from '../../context/CleanupJobContext';

const POLL_INTERVAL = 30000;

const FailedCleanupJobs = () => {
  const [open, setOpen] = useState(null);
  const [actionError, setActionError] = useState('');
  const [checking, setChecking] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmedJobs, setConfirmedJobs] = useState({});
  const [retryingId, setRetryingId] = useState(null);

  const { refreshFailedCount } = useCleanupJobs();

  const isFetching = useRef(false);
  const isRetrying = useRef(false);

  // Automatically hide success message after 3 seconds
  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess('');
    }, 3000);

    return () => clearTimeout(timer);
  }, [success]);

  // Fetch failed cleanup jobs
  const fetchFailedJobs = useCallback(async (silent = false) => {
    // Prevent overlapping requests
    if (isFetching.current || isRetrying.current) return;

    isFetching.current = true;
    setChecking(true);

    if (!silent) {
      setLoading(true);
    }

    try {
      const { data } = await api.get('/cleanup-jobs/failed');

      if (!Array.isArray(data.data)) throw new Error('Invalid response');
      const latestJobs = data.data;
      setError('');

      setJobs(latestJobs);

      // Preserve checkboxes for unchanged jobs
      setConfirmedJobs((previous) => {
        const updated = {};

        latestJobs.forEach((job) => {
          if (job.updatedAt && previous[job._id] === job.updatedAt) {
            updated[job._id] = previous[job._id];
          }
        });

        return updated;
      });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load failed cleanup jobs.',
      );
    } finally {
      setLoading(false);
      isFetching.current = false;
      setChecking(false);
    }
  }, []);

  // Automatic polling

  useEffect(() => {
    let intervalId = null;

    const stopPolling = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startPolling = () => {
      stopPolling();

      if (document.hidden) return;

      intervalId = setInterval(() => {
        fetchFailedJobs(true);
      }, POLL_INTERVAL);
    };

    // Handle browser tab visibility

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        fetchFailedJobs(true);
        startPolling();
      }
    };

    // Initial page load

    fetchFailedJobs();

    startPolling();

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Stop polling when component unmounts

    return () => {
      stopPolling();

      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchFailedJobs]);

  // Manually retry a failed cleanup job

  const handleRetry = async (job) => {
    const jobId = job._id;

    if (
      !job.updatedAt ||
      error ||
      confirmedJobs[jobId] !== job.updatedAt ||
      isRetrying.current ||
      isFetching.current
    ) {
      return;
    }

    isRetrying.current = true;

    setRetryingId(jobId);
    setActionError('');
    setSuccess('');

    try {
      await api.post(`/cleanup-jobs/${jobId}/retry`, {
        issueResolved: true,
      });

      setSuccess('Retry scheduled. The cleanup worker will process this job.');

      // Remove the requeued job from the failed list

      setJobs((previous) => previous.filter((job) => job._id !== jobId));

      // Remove its checkbox confirmation

      setConfirmedJobs((previous) => {
        const updated = { ...previous };

        delete updated[jobId];

        return updated;
      });
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Unable to schedule cleanup retry.',
      );

      return;
    } finally {
      isRetrying.current = false;
      setRetryingId(null);
    }

    // Immediately refresh list and sidebar count

    const [, badge] = await Promise.allSettled([
      fetchFailedJobs(true),
      Promise.resolve().then(refreshFailedCount),
    ]);
    if (badge.status === 'rejected')
      setActionError('The sidebar count could not be refreshed.');
  };

  return (
    <section className="min-w-0 space-y-4 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Failed cleanup jobs
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review media deletion errors before scheduling another attempt.
          </p>
        </div>
        <span className="text-xs text-slate-500">
          Checks every 30 seconds while this tab is visible
        </span>
      </header>
      {error && (
        <div
          role="alert"
          className="flex flex-wrap justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <span>
            {error} {jobs.length > 0 ? 'Showing previous results.' : ''}
          </span>
          <button
            type="button"
            disabled={checking || !!retryingId}
            className="font-semibold underline"
            onClick={() => fetchFailedJobs(jobs.length > 0)}
          >
            Reload list
          </button>
        </div>
      )}
      {actionError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {actionError}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
        >
          {success}
        </p>
      )}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
          <h3 className="font-semibold">Needs attention</h3>
          <span role="status" className="text-xs font-medium text-slate-600">
            {loading
              ? 'Loading jobs…'
              : error
                ? 'Update unavailable'
                : jobs.length + ' failed'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table
            className="w-full min-w-[680px] text-left text-sm"
            aria-label="Failed cleanup jobs"
          >
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                {[
                  'Course',
                  'Error type',
                  'Automatic failures',
                  'Updated (IST)',
                  'Details',
                ].map((label) => (
                  <th key={label} className="px-4 py-3 font-semibold">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody aria-busy={loading} className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton columns={5} rows={4} statusColumn={1} />
              ) : !jobs.length ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-slate-600"
                  >
                    {error ? (
                      'Cleanup information is unavailable.'
                    ) : (
                      <>
                        <CircleCheck className="mx-auto mb-3 text-emerald-600" />
                        <strong>No failed cleanup jobs</strong>
                        <p className="mt-1 text-xs">
                          No jobs currently require manual recovery.
                        </p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                jobs.map((job) => {
                  const id = job._id;
                  const expanded = open === id;
                  const permanent = job.errorType === 'PERMANENT';
                  const confirmed =
                    Boolean(job.updatedAt) &&
                    confirmedJobs[id] === job.updatedAt;
                  return (
                    <Fragment key={id}>
                      <tr
                        className={
                          expanded ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                        }
                      >
                        <td className="max-w-xs break-words px-4 py-4 font-semibold">
                          {job.courseTitle || 'Deleted course'}
                          <span className="mt-1 block break-all text-xs font-normal text-slate-500">
                            {job.errorCode || 'Unknown error'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              'rounded-md px-2 py-1 text-xs font-medium ' +
                              (permanent
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-800')
                            }
                          >
                            {job.errorType || 'Unknown'}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {job.retryCount ?? 0} / 3
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {job.updatedAt
                            ? new Date(job.updatedAt).toLocaleString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : 'Unavailable'}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-controls={'job-' + id}
                            disabled={!!retryingId}
                            onClick={() => setOpen(expanded ? null : id)}
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700"
                          >
                            {expanded ? 'Close' : 'Review'}
                            <ChevronDown
                              size={15}
                              className={expanded ? 'rotate-180' : ''}
                            />
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr id={'job-' + id}>
                          <td colSpan={5} className="bg-slate-50 p-4">
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                              <div className="flex flex-wrap justify-between gap-3 text-xs text-slate-600">
                                <span>
                                  Course ID · {job.courseId || 'Unavailable'}
                                </span>
                                <span>
                                  Manual retries · {job.manualRetryCount ?? 0}
                                </span>
                              </div>
                              <h4 className="mb-1 mt-4 font-semibold">
                                Error details
                              </h4>
                              <p className="whitespace-pre-wrap break-all rounded-md bg-slate-50 p-3 font-mono text-xs">
                                {job.lastError || 'No error details available.'}
                              </p>
                              {permanent && (
                                <p className="mt-3 rounded-md bg-amber-50 p-3 text-amber-900">
                                  This error needs technical intervention. Fix
                                  the cause before retrying.
                                </p>
                              )}
                              {!job.updatedAt && (
                                <p className="mt-3 text-red-700">
                                  Retry unavailable because the last update time
                                  is missing.
                                </p>
                              )}
                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                <label className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={confirmed}
                                    disabled={
                                      !job.updatedAt || !!retryingId || !!error
                                    }
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setConfirmedJobs((prev) => ({
                                        ...prev,
                                        [id]: checked ? job.updatedAt : null,
                                      }));
                                    }}
                                  />
                                  I have investigated and resolved the issue.
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleRetry(job)}
                                  disabled={
                                    !confirmed ||
                                    !!retryingId ||
                                    checking ||
                                    !!error
                                  }
                                  className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {retryingId === id
                                    ? 'Scheduling…'
                                    : 'Retry cleanup'}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
export default FailedCleanupJobs;
