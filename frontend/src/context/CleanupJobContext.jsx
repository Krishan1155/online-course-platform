
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';

import api from '../api/axios';

const CleanupJobContext = createContext(null);

const POLL_INTERVAL = 60000;

export const CleanupJobProvider = ({ children }) => {

  const [failedCount, setFailedCount] = useState(0);
  const [error, setError] = useState('');

  const isFetching = useRef(false);
  const isMounted = useRef(false);


  // Fetch failed cleanup job count

  const refreshFailedCount = useCallback(async () => {

    // Prevent overlapping API requests
    if (isFetching.current) return;

    isFetching.current = true;

    try {

      const { data } = await api.get(
        '/cleanup-jobs/failed/count'
      );

      if (isMounted.current) {

        setFailedCount(data.count ?? 0);
        setError('');

      }

    } catch (err) {

      if (isMounted.current) {

        setError(
          err.response?.data?.message ||
          'Unable to fetch failed cleanup job count.'
        );

      }

      console.error(
        'Failed cleanup count error:',
        err.message
      );

    } finally {

      isFetching.current = false;

    }

  }, []);


  // Polling lifecycle

  useEffect(() => {

    isMounted.current = true;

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

      // Fetch immediately
      refreshFailedCount();

      // Fetch every 30 seconds
      intervalId = setInterval(
        refreshFailedCount,
        POLL_INTERVAL
      );

    };


    // Handle browser tab visibility

    const handleVisibilityChange = () => {

      if (document.hidden) {

        stopPolling();

      } else {

        startPolling();

      }

    };


    startPolling();

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    );


    // Cleanup when admin layout unmounts

    return () => {

      isMounted.current = false;

      stopPolling();

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      );

    };

  }, [refreshFailedCount]);


  return (

    <CleanupJobContext.Provider
      value={{
        failedCount,
        refreshFailedCount,
        error,
      }}
    >
      {children}
    </CleanupJobContext.Provider>

  );

};


// Custom hook

export const useCleanupJobs = () => {

  const context = useContext(CleanupJobContext);

  if (!context) {

    throw new Error(
      'useCleanupJobs must be used within CleanupJobProvider'
    );

  }

  return context;

};
