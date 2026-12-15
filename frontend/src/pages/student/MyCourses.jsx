import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiHeart, FiBookOpen } from 'react-icons/fi';

import api from '../../api/axios';

import LoadingSpinner from '../../components/LoadingSpinner';
import CourseCard from '../../components/CourseCard';

import { useShopping } from '../../context/ShoppingContext';

import {
  getImageUrl,
  formatDuration,
} from '../../utils/helpers';


const MyCourses = () => {

  const { t } = useTranslation();

  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab =
    searchParams.get('tab') === 'wishlist'
      ? 'wishlist'
      : 'courses';


  // ---> Enrollment State

  const [enrollments, setEnrollments] = useState([]);

  const [loading, setLoading] = useState(true);

  const [enrollmentError, setEnrollmentError] = useState('');

  const [enrollmentsLoaded, setEnrollmentsLoaded] =
    useState(false);

  const [retryKey, setRetryKey] = useState(0);


  // ---> Wishlist State from ShoppingContext

  const {
    wishlist,
    loading: wishlistLoading,
    initialized,
    error: wishlistError,
    refreshShopping,
  } = useShopping();


  // ---> Fetch Enrollments Only When Required

  useEffect(() => {

    if (
      activeTab !== 'courses' ||
      enrollmentsLoaded
    ) {
      return;
    }

    const controller = new AbortController();

    let active = true;

    const fetchEnrollments = async () => {

      setLoading(true);

      setEnrollmentError('');

      try {

        const { data } = await api.get(
          '/enrollments/my',
          {
            signal: controller.signal,
          }
        );

        if (!active) return;

        setEnrollments(
          [...data.data]
            .filter((item) => item.course)
            .sort(
              (a, b) =>
                (a.progress?.progressPercentage ?? 0) -
                (b.progress?.progressPercentage ?? 0)
            )
        );

        setEnrollmentsLoaded(true);

      } catch (error) {

        if (!active) return;

        setEnrollmentError(
          error.response?.data?.message ||
          t('shopping.actionFailed')
        );

      } finally {

        if (active) {
          setLoading(false);
        }
      }
    };

    fetchEnrollments();

    return () => {
      active = false;
      controller.abort();
    };

  }, [activeTab, enrollmentsLoaded, retryKey, t]);


  // ---> Change Active Tab

  const handleTabChange = (tab) => {

    const params = new URLSearchParams(searchParams);

    if (tab === 'wishlist') {

      params.set('tab', 'wishlist');

    } else {

      params.delete('tab');
    }

    setSearchParams(params);
  };


  return (
    <div className="min-h-[70vh] bg-white">

      {/* My Learning Header */}

      <section className="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-700 text-white">

        <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">

          <h1 className="mb-8 text-3xl font-bold sm:text-4xl">
            {t('learning.title')}
          </h1>


          {/* Navigation Tabs */}

          <div className="flex gap-8">

            <button
              type="button"
              aria-pressed={activeTab === 'courses'}
              onClick={() => handleTabChange('courses')}
              className={`border-b-4 pb-4 text-sm font-semibold transition-colors sm:text-base ${activeTab === 'courses'
                  ? 'border-white text-white'
                  : 'border-transparent text-indigo-200 hover:text-white'
                }`}
            >
              {t('learning.allCourses')}
            </button>


            <button
              type="button"
              aria-pressed={activeTab === 'wishlist'}
              onClick={() => handleTabChange('wishlist')}
              className={`border-b-4 pb-4 text-sm font-semibold transition-colors sm:text-base ${activeTab === 'wishlist'
                  ? 'border-white text-white'
                  : 'border-transparent text-gray-400 hover:text-white'
                }`}
            >
              {t('shopping.wishlist')}
            </button>

          </div>

        </div>

      </section>


      {/* Page Content */}

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">


        {/* ===================================== */}
        {/* ALL COURSES TAB                       */}
        {/* ===================================== */}

        {activeTab === 'courses' && (

          <>

            {loading ? (

              <div className="flex justify-center py-24">
                <LoadingSpinner size="lg" />
              </div>

            ) : enrollmentError ? (

              <div className="py-16 text-center">

                <p role="alert" className="mb-4 text-red-600">
                  {enrollmentError}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setRetryKey((prev) => prev + 1);
                  }}
                  className="btn-primary"
                >
                  {t('shopping.retry')}
                </button>

              </div>

            ) : enrollments.length === 0 ? (

              /* Empty Enrollments */

              <div className="flex flex-col items-center py-20 text-center">

                <FiBookOpen className="mb-5 h-14 w-14 text-gray-400" />

                <h2 className="mb-2 text-xl font-bold text-gray-900">
                  {t('learning.emptyCourses')}
                </h2>

                <p className="mb-6 text-sm text-gray-500">
                  {t('learning.emptyCoursesDescription')}
                </p>

                <Link
                  to="/courses"
                  className="btn-primary"
                >
                  {t('learning.browseCourses')}
                </Link>

              </div>

            ) : (

              /* Existing Enrolled Courses */

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

                {enrollments.map((enrollment) => {

                  const course = enrollment.course;

                  const progress =
                    enrollment.progress?.progressPercentage || 0;

                  return (

                    <div
                      key={enrollment._id}
                      className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                    >

                      {/* Course Thumbnail */}

                      <Link
                        to={`/learn/${course._id}`}
                        className="block aspect-video overflow-hidden bg-gray-100"
                      >
                        <img
                          src={getImageUrl(course.thumbnail)}
                          alt={course.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </Link>


                      <div className="flex flex-1 flex-col p-4">

                        {/* Course Title */}

                        <Link to={`/learn/${course._id}`}>

                          <h3 className="mb-1 line-clamp-2 font-semibold text-gray-900 hover:text-indigo-600">
                            {course.title}
                          </h3>

                        </Link>


                        {/* Instructor */}

                        <p className="mb-4 text-sm text-gray-500">
                          {t('learning.byInstructor', {
                            name: course.instructor,
                          })}
                        </p>


                        {/* Progress */}

                        <div className="mb-3 mt-auto">

                          <div className="mb-1 flex justify-between text-xs">

                            <span
                              className={
                                progress === 100
                                  ? 'font-medium text-green-600'
                                  : 'text-gray-500'
                              }
                            >
                              {progress === 100
                                ? `✓ ${t('learning.completed')}`
                                : t('learning.progress')}
                            </span>

                            <span className="font-medium text-gray-600">
                              {progress}%
                            </span>

                          </div>


                          {/* Progress Bar */}

                          <div
                            role="progressbar"
                            aria-label={t('learning.progress')}
                            aria-valuenow={progress}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-2 overflow-hidden rounded-full bg-gray-200"
                          >

                            <div
                              className={`h-full rounded-full transition-all ${progress === 100
                                  ? 'bg-green-600'
                                  : 'bg-primary-600'
                                }`}
                              style={{
                                width: `${progress}%`,
                              }}
                            />

                          </div>

                        </div>


                        {/* Course Information */}

                        <div className="mb-4 text-xs text-gray-500">

                          {t('shopping.lessons', {
                            count: course.totalLessons || 0,
                          })}

                          {' · '}

                          {formatDuration(course.totalDuration)}

                        </div>


                        {/* Continue Learning */}

                        <Link
                          to={`/learn/${course._id}`}
                          className="btn-primary block w-full text-center"
                        >
                          {progress === 100
                            ? t('learning.viewCourse')
                            : t('learning.continueLearning')}
                        </Link>

                      </div>

                    </div>

                  );
                })}

              </div>

            )}

          </>

        )}


        {/* ===================================== */}
        {/* WISHLIST TAB                          */}
        {/* ===================================== */}

        {activeTab === 'wishlist' && (

          <>

            {wishlistLoading ? (

              <div className="flex justify-center py-24">
                <LoadingSpinner size="lg" />
              </div>

            ) : !initialized ? (

              /* Wishlist Loading Error */

              <div className="py-16 text-center">

                <p role="alert" className="mb-4 text-red-600">
                  {wishlistError || t('shopping.actionFailed')}
                </p>

                <button
                  type="button"
                  onClick={refreshShopping}
                  className="btn-primary"
                >
                  {t('shopping.retry')}
                </button>

              </div>

            ) : wishlist.length === 0 ? (

              /* Empty Wishlist */

              <div className="flex flex-col items-center py-20 text-center">

                <FiHeart className="mb-5 h-14 w-14 text-gray-400" />

                <h2 className="mb-2 text-xl font-bold text-gray-900">
                  {t('shopping.emptyWishlist')}
                </h2>

                <p className="mb-6 text-sm text-gray-500">
                  {t('learning.emptyWishlistDescription')}
                </p>

                <Link
                  to="/courses"
                  className="btn-primary"
                >
                  {t('learning.browseCourses')}
                </Link>

              </div>

            ) : (

              /* Reuse Existing CourseCard */

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

                {wishlist.map((course) => (

                  <CourseCard
                    key={course._id}
                    course={course}
                  />

                ))}

              </div>

            )}

          </>

        )}

      </div>

    </div>
  );
};

export default MyCourses;