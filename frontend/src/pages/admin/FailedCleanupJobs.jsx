import {
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';

import api from '../../api/axios';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useCleanupJobs } from '../../context/CleanupJobContext';

const POLL_INTERVAL = 30000;

const FailedCleanupJobs = () => {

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

    if (!silent) 
    {
      setLoading(true);
    }

    setError('');

    try {

      const { data } = await api.get('/cleanup-jobs/failed');

      const latestJobs = data.data || [];

      setJobs(latestJobs);

      // Preserve checkboxes for unchanged jobs
      setConfirmedJobs(previous => {

        const updated = {};

        latestJobs.forEach(job => {

          if (previous[job._id] === job.updatedAt) {
            updated[job._id] = previous[job._id];
          }

        });

        return updated;

      });

    } catch (err) {

      setError(
        err.response?.data?.message ||
        'Unable to load failed cleanup jobs.'
      );

    } finally {

      setLoading(false);
      isFetching.current = false;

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

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );


    // Stop polling when component unmounts

    return () => {

      stopPolling();

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );

    };

  }, [fetchFailedJobs]);


  // Manually retry a failed cleanup job

  const handleRetry = async (job) => {

    const jobId = job._id;

    if (
      confirmedJobs[jobId] !== job.updatedAt ||
      isRetrying.current ||
      isFetching.current
    ) {
      return;
    }

    isRetrying.current = true;

    setRetryingId(jobId);
    setError('');
    setSuccess('');

    try {

      const { data } = await api.post(
        `/cleanup-jobs/${jobId}/retry`,
        {
          issueResolved: true,
        }
      );

      setSuccess(
        data.message ||
        'Cleanup retry scheduled successfully.'
      );


      // Remove the requeued job from the failed list

      setJobs(previous =>
        previous.filter(job => job._id !== jobId)
      );


      // Remove its checkbox confirmation

      setConfirmedJobs(previous => {

        const updated = { ...previous };

        delete updated[jobId];

        return updated;

      });

    } catch (err) {

      setError(
        err.response?.data?.message ||
        'Unable to schedule cleanup retry.'
      );

      return;

    } finally {

      isRetrying.current = false;
      setRetryingId(null);

    }


    // Immediately refresh list and sidebar count

    await Promise.all([
      fetchFailedJobs(true),
      refreshFailedCount(),
    ]);

  };


  return (

    <section className="card">

      {/* Section heading */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

        {/* Section heading */}

        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-900">
            Failed Cleanup Jobs
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Manage unsuccessful course media cleanup operations.
          </p>

          <p className="mt-1 text-xs text-gray-400">
            Automatically refreshes every 30 seconds while this tab is visible.
          </p>
        </div>
      </div>


      {/* Error message */}

      {error && (

        <div
          role="alert"
          className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>

      )}


      {/* Success message */}

      {success && (

        <div
          role="status"
          className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700"
        >
          {success}
        </div>

      )}


      {/* Loading state */}

      {loading ? (

        <div className="flex justify-center py-8">
          <LoadingSpinner size="lg" />
        </div>

      ) : error && jobs.length === 0 ? (

        <p className="py-4 text-sm text-gray-500">
          Cleanup job information is unavailable.
        </p>

      ) : jobs.length === 0 ? (

        /* Empty state */

        <div className="rounded-lg border border-dashed border-gray-200 p-6 text-center">

          <p className="font-medium text-gray-700">
            No failed cleanup jobs
          </p>

          <p className="mt-2 text-sm text-gray-500">
            No cleanup jobs currently require manual recovery.
          </p>

        </div>

      ) : (

        <div className="space-y-4">

          <p className="text-sm font-medium text-red-600">
            {jobs.length} failed cleanup job(s)
          </p>


          {jobs.map((job) => (

            <div
              key={job._id}
              className="rounded-lg border border-gray-200 p-4"
            >

              {/* Course name and status */}

              <div className="flex flex-wrap items-center justify-between gap-2">

                <h4 className="font-semibold text-gray-900">
                  {job.courseTitle || 'Deleted Course'}
                </h4>

                <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">
                  FAILED
                </span>

              </div>


              {/* Job information */}

              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">

                <div>

                  <p className="text-gray-500">
                    Course ID
                  </p>

                  <p className="break-all font-medium">
                    {job.courseId}
                  </p>

                </div>


                <div>

                  <p className="text-gray-500">
                    Error Type
                  </p>

                  <p className={`font-medium ${job.errorType === 'PERMANENT'
                    ? 'text-red-600'
                    : 'text-amber-600'
                    }`}>
                    {job.errorType || 'UNKNOWN'}
                  </p>

                </div>


                <div>

                  <p className="text-gray-500">
                    Error Code
                  </p>

                  <p className="break-all font-medium">
                    {job.errorCode || 'UnknownError'}
                  </p>

                </div>


                <div>

                  <p className="text-gray-500">
                    Automatic Failures
                  </p>

                  <p className="font-medium">
                    {job.retryCount ?? 0} / 3
                  </p>

                </div>


                <div>

                  <p className="text-gray-500">
                    Manual Retries
                  </p>

                  <p className="font-medium">
                    {job.manualRetryCount ?? 0}
                  </p>

                </div>


                <div>

                  <p className="text-gray-500">
                    Last Updated
                  </p>

                  <p className="font-medium">
                    {new Date(job.updatedAt).toLocaleString('en-IN')}
                  </p>

                </div>

              </div>


              {/* Error details */}

              <div className="mt-4 rounded-lg bg-gray-50 p-3">

                <p className="text-xs font-medium text-gray-500">
                  Error Details
                </p>

                <p className="mt-1 break-words text-sm text-gray-700">
                  {job.lastError || 'No error details available.'}
                </p>

              </div>


              {/* Permanent error warning */}

              {job.errorType === 'PERMANENT' && (

                <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

                  This error requires technical intervention.
                  Resolve the underlying issue before retrying.

                </div>

              )}


              {/* Manual retry confirmation */}

              <label className="mt-4 flex items-start gap-2 text-sm text-gray-600">

                <input
                  type="checkbox"
                  className="mt-1"
                  checked={
                    confirmedJobs[job._id] === job.updatedAt
                  }
                  disabled={retryingId !== null}
                  onChange={(e) => {

                    const checked = e.target.checked;

                    setConfirmedJobs(previous => ({
                      ...previous,
                      [job._id]: checked
                        ? job.updatedAt
                        : null,
                    }));

                  }}
                />

                <span>
                  I have investigated and resolved the
                  underlying issue.
                </span>

              </label>


              {/* Retry button */}

              <button
                type="button"
                onClick={() => handleRetry(job)}
                disabled={
                  confirmedJobs[job._id] !== job.updatedAt ||
                  retryingId !== null
                }
                className="btn-primary mt-4 disabled:cursor-not-allowed disabled:opacity-50"
              >

                {retryingId === job._id
                  ? 'Scheduling Retry...'
                  : 'Retry Cleanup'}

              </button>

            </div>

          ))}

        </div>

      )}

    </section>

  );

};

export default FailedCleanupJobs;
