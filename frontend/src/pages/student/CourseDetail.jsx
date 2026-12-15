import { useEffect, useState, useRef } from 'react';

import {

  Link,

  useNavigate,

  useParams,

} from 'react-router-dom';

import { MessageSquare } from 'lucide-react';

import api from '../../api/axios';

import { useAuth } from '../../context/AuthContext';

import { useShopping } from '../../context/ShoppingContext';
import { useTranslation } from 'react-i18next';
import { FiHeart } from 'react-icons/fi';



import Alert from '../../components/Alert';

import LoadingSpinner from '../../components/LoadingSpinner';



import {

  formatPrice,

  getImageUrl,

  getLevelColor,

  formatDuration,

} from '../../utils/helpers';

import ReviewCard from '../../components/ReviewCard';





const CourseDetail = () => {

  const { id } = useParams();



  const {
    isAuthenticated,
    user,
    canLearn,
  } = useAuth();



  const navigate = useNavigate();

  const { t } = useTranslation();

  const {
    isInCart,
    isWishlisted,
    isPending,
    addToCart,
    toggleWishlist,
    moveToWishlist,
    initialized,
    loading: shoppingLoading,
    removePurchasedCourses,
  } = useShopping();



  const [course, setCourse] = useState(null);

  const [reviews, setReviews] = useState([]);

  const [userReview, setUserReview] = useState(null);

  const [loading, setLoading] = useState(true);

  const [reviewsLoading, setReviewsLoading] = useState(true);

  const [enrolling, setEnrolling] = useState(false);

  const [paymentPending, setPaymentPending] = useState(false);

  const checkoutLock = useRef(false);

  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const [error, setError] = useState('');

  const [success, setSuccess] = useState('');

  const [rating, setRating] = useState(5);

  const [comment, setComment] = useState('');

  const [reviewPage, setReviewPage] = useState(1);

  const [hasMoreReviews, setHasMoreReviews] = useState(false);

  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);

  const [reviewsError, setReviewsError] = useState('');

  const [reviewVersion, setReviewVersion] = useState(0);

  const reviewRequestRef = useRef(0);

  const loadMoreLock = useRef(false);



  // =====================================================
  // FETCH COURSE
  // =====================================================

  useEffect(() => {

    let cancelled = false;

    const fetchCourse = async () => {

      setLoading(true);
      setError('');
      setCourse(null);

      try {

        const { data } = await api.get(`/courses/${id}`);

        if (!cancelled) {
          setCourse(data.data);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            err.response?.data?.message ||
            'Unable to load course.'
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    };

    fetchCourse();

    return () => {
      cancelled = true;
    };

  }, [id, isAuthenticated, user?._id]);


  // =====================================================
  // FETCH REVIEWS
  // =====================================================

  useEffect(() => {

    fetchReviews();

    return () => {
      reviewRequestRef.current++;
    };

  }, [id, isAuthenticated, user?._id]);


  // =====================================================

  // FETCH REVIEWS

  // PUBLIC

  // =====================================================



  const fetchReviews = async () => {

    const requestId = ++reviewRequestRef.current;

    try {

      setReviewsLoading(true);
      setReviewsError('');
      setHasMoreReviews(false);
      setReviews([]);
      setUserReview(null);

      const { data } = await api.get(
        `/reviews/course/${id}`,
        {
          params: {
            page: 1,
          },
        }
      );

      if (requestId !== reviewRequestRef.current) return;

      setReviews(data.data.reviews || []);

      setUserReview(data.data.userReview || null);

      setReviewPage(1);

      setHasMoreReviews(
        data.data.pagination?.hasMore ?? false
      );

      setReviewVersion((prev) => prev + 1);

      if (data.data.userReview) {

        setRating(data.data.userReview.rating);

        setComment(data.data.userReview.comment);

      } else {

        setRating(5);

        setComment('');

      }

    } catch (err) {

      if (requestId !== reviewRequestRef.current) return;

      console.error(
        'Fetch reviews failed:',
        err.response?.data || err.message
      );

      setReviewsError(
        'Unable to load reviews. Please try again.'
      );

    } finally {

      if (requestId === reviewRequestRef.current) {
        setReviewsLoading(false);
      }

    }

  };


  // --> load more review 
  const loadMoreReviews = async () => {

    if (
      !hasMoreReviews ||
      reviewsLoading ||
      loadMoreLock.current
    ) return;

    loadMoreLock.current = true;

    const requestId = reviewRequestRef.current;

    try {

      setLoadingMoreReviews(true);

      setReviewsError('');

      const nextPage = reviewPage + 1;

      const { data } = await api.get(
        `/reviews/course/${id}`,
        {
          params: {
            page: nextPage,
          },
        }
      );

      if (requestId !== reviewRequestRef.current) return;

      setReviews((prev) => {

        const existingIds = new Set(
          prev.map((review) => review._id)
        );

        const newReviews = data.data.reviews.filter(
          (review) => !existingIds.has(review._id)
        );

        return [...prev, ...newReviews];

      });

      setReviewPage(nextPage);

      setHasMoreReviews(
        data.data.pagination.hasMore
      );

    } catch (err) {

      if (requestId !== reviewRequestRef.current) return;

      console.error('Fetch reviews error:', err);

      console.error('API response:', err.response?.data);

      setReviewsError(
        'Unable to load reviews. Please try again.'
      );

    }
    finally {

      loadMoreLock.current = false;

      setLoadingMoreReviews(false);

    }

  };


  // =====================================================
  // SHOPPING CART AND WISHLIST
  // =====================================================

  const handleAddToCart = async () => {
    if (!course || course.isEnrolled) return;

    setError('');

    try {
      await addToCart(course);
    } catch (err) {
      setError(
        err.message || t('shopping.actionFailed')
      );
    }
  };


  const handleToggleWishlist = async () => {

    if (!course || course.isEnrolled) return;

    if (!canLearn) {
      return;
    }

    if (shoppingDisabled || checkoutLock.current) {
      return;
    }

    setError('');

    try {

      if (inCart) {

        // Move course from cart to wishlist
        await moveToWishlist(course._id);

      } else {

        // Add or remove course from wishlist
        await toggleWishlist(course);

      }

    } catch (err) {

      setError(
        err.message || t('shopping.actionFailed')
      );

    }
  };


  // =====================================================
  // FREE ENROLL
  // =====================================================

  const handleFreeEnroll = async () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/courses/${id}`,
        },
      });

      return;
    }

    if (
      !canLearn ||
      checkoutLock.current ||
      paymentPending ||
      !course ||
      course.isEnrolled ||
      course.price !== 0 ||
      !initialized ||
      shoppingLoading ||
      isPending(course._id)
    ) {
      return;
    }

    checkoutLock.current = true;

    setEnrolling(true);
    setError('');
    setSuccess('');

    try {
      await api.post(`/enrollments/free/${id}`);

      setCourse((prev) => ({
        ...prev,
        isEnrolled: true,
      }));

      // Synchronize cart and wishlist
      removePurchasedCourses([id]);

      setSuccess(
        t('shopping.enrollmentSuccess', {
          defaultValue: 'Successfully enrolled!',
        })
      );

      navigate(`/learn/${id}`, {
        replace: true,
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        t('shopping.actionFailed')
      );

    } finally {
      checkoutLock.current = false;
      setEnrolling(false);
    }
  };



  // =====================================================
  // PAYMENT — SINGLE COURSE
  // =====================================================

  const handlePayment = async () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/courses/${id}`,
        },
      });

      return;
    }

    if (
      !canLearn ||
      checkoutLock.current ||
      paymentPending ||
      !course ||
      course.isEnrolled ||
      course.price <= 0 ||
      !initialized ||
      shoppingLoading ||
      isPending(course._id)
    ) {
      return;
    }

    checkoutLock.current = true;

    setEnrolling(true);
    setError('');
    setSuccess('');

    const releaseCheckout = () => {
      checkoutLock.current = false;
      setEnrolling(false);
    };

    let verificationStarted = false;

    try {
      // 1. Check Razorpay availability
      if (!window.Razorpay) {
        throw new Error(
          t('shopping.paymentGatewayUnavailable', {
            defaultValue:
              'Payment gateway is unavailable. Please try again.',
          })
        );
      }

      // 2. Create single-course payment order
      const { data } = await api.post(
        '/payments/create-order',
        {
          courseId: id,
        }
      );

      const orderData = data.data;

      // 3. Configure Razorpay
      const options = {
        key: orderData.keyId,

        amount: orderData.amount,

        currency: orderData.currency,

        name: 'CoursePlatform',

        description: orderData.courseTitle,

        order_id: orderData.orderId,

        // 4. Verify payment
        handler: async (response) => {
          verificationStarted = true;

          try {
            const { data: verification } =
              await api.post('/payments/verify', {
                razorpay_order_id:
                  response.razorpay_order_id,

                razorpay_payment_id:
                  response.razorpay_payment_id,

                razorpay_signature:
                  response.razorpay_signature,

                paymentId: orderData.paymentId,
              });

            // 5. Payment and enrollment completed
            if (
              verification.success &&
              verification.data?.fulfillmentStatus ===
              'completed'
            ) {
              setCourse((prev) => ({
                ...prev,
                isEnrolled: true,
              }));

              // Synchronize cart and wishlist
              removePurchasedCourses(
                verification.data.enrolledCourseIds
              );

              setSuccess(
                t('shopping.paymentSuccess', {
                  defaultValue:
                    'Payment successful!',
                })
              );

              navigate(`/learn/${id}`, {
                replace: true,
              });

              return;
            }

            // 6. Payment received but enrollment pending
            setPaymentPending(true);

            setError(
              verification.message ||
              t('shopping.paymentPending', {
                defaultValue:
                  'Payment received. Enrollment is pending. Please do not pay again.',
              })
            );

          } catch (err) {
            // Payment may already be captured.
            // Do not allow another payment attempt.
            setPaymentPending(true);

            setError(
              t('shopping.verificationFailed', {
                defaultValue:
                  'Unable to confirm your payment. Please do not pay again. Contact support.',
              })
            );

            console.error(
              'Payment verification failed:',
              err.message
            );

          } finally {
            releaseCheckout();
          }
        },

        // 7. Prefill student information
        prefill: {
          name: user?.name,
          email: user?.email,
        },

        theme: {
          color: '#4f46e5',
        },

        // 8. Handle popup dismissal
        modal: {
          ondismiss: () => {
            if (!verificationStarted) {
              releaseCheckout();
            }
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      // 9. Handle failed payment
      razorpay.on('payment.failed', () => {
        setError(
          t('shopping.paymentFailed', {
            defaultValue:
              'Payment failed. Please check your payment details.',
          })
        );

        // Do not release checkout lock here.
        // Razorpay may allow retrying inside the popup.
      });

      // 10. Open Razorpay Checkout
      razorpay.open();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        t('shopping.actionFailed')
      );

      releaseCheckout();
    }
  };



  // =====================================================

  // SUBMIT REVIEW

  // =====================================================



  const handleSubmitReview =

    async (event) => {

      event.preventDefault();



      if (!isAuthenticated) {

        navigate('/login', {

          state: {

            from: `/courses/${id}`,

          },

        });



        return;

      }



      if (!course?.isEnrolled) {

        setError(

          'You must enroll in this course before reviewing it.'

        );



        return;

      }



      if (!comment.trim()) {

        setError(

          'Please write a review.'

        );



        return;

      }



      setReviewSubmitting(true);

      setError('');

      setSuccess('');



      try {

        if (userReview) {

          await api.put(

            `/reviews/${userReview._id}`,

            {

              rating,

              comment,

            }

          );



          setSuccess(

            'Review updated successfully.'

          );

        } else {

          await api.post(

            `/reviews/course/${id}`,

            {

              rating,

              comment,

            }

          );



          setSuccess(

            'Review submitted successfully.'

          );

        }



        await fetchReviews();



        const courseResponse =

          await api.get(

            `/courses/${id}`

          );



        setCourse(

          courseResponse.data.data

        );

      } catch (err) {

        setError(

          err.message

        );

      } finally {

        setReviewSubmitting(false);

      }

    };



  // =====================================================

  // DELETE REVIEW

  // =====================================================



  const handleDeleteReview =

    async () => {

      if (!userReview) {

        return;

      }



      const confirmed =

        window.confirm(

          'Are you sure you want to delete your review?'

        );



      if (!confirmed) {

        return;

      }



      try {

        setError('');

        setSuccess('');



        await api.delete(

          `/reviews/${userReview._id}`

        );



        setUserReview(null);

        setRating(5);

        setComment('');



        await fetchReviews();



        const courseResponse =

          await api.get(

            `/courses/${id}`

          );



        setCourse(

          courseResponse.data.data

        );



        setSuccess(

          'Review deleted successfully.'

        );

      } catch (err) {

        setError(

          err.message

        );

      }

    };


  // =====================================================

  // STAR DISPLAY

  // =====================================================



  const renderStars = (

    value,

    size = 'text-base'

  ) => {

    const rounded =

      Math.round(value);



    return (

      <span

        className={`${size} tracking-wide text-amber-500`}

      >

        {Array.from(

          { length: 5 },

          (_, index) =>

            index < rounded

              ? '★'

              : '☆'

        ).join('')}

      </span>

    );

  };



  // =====================================================

  // LOADING

  // =====================================================



  if (loading) {

    return (

      <div className="flex justify-center py-24">

        <LoadingSpinner size="lg" />

      </div>

    );

  }



  // =====================================================

  // COURSE NOT FOUND

  // =====================================================



  if (!course) {

    return (

      <div className="mx-auto max-w-7xl px-4 py-16 text-center">

        <Alert

          type="error"

          message={

            error ||

            'Course not found'

          }

        />



        <Link

          to="/courses"

          className="btn-primary mt-4 inline-block"

        >

          Browse Courses

        </Link>

      </div>

    );

  }



  const totalLessons =

    course.modules?.reduce(

      (sum, module) =>

        sum +

        (module.lessons

          ?.length || 0),

      0

    ) || 0;



  const courseRating = Number(
    course.ratingAverage || 0
  );



  const ratingCount =

    course.ratingCount || 0;

  const inCart = isInCart(course._id);

  const wishlisted = isWishlisted(course._id);

  const shoppingPending = isPending(course._id);

  const shoppingDisabled =
    shoppingLoading ||
    !initialized ||
    shoppingPending ||
    enrolling ||
    paymentPending;


  const purchaseDisabled =
    shoppingDisabled ||
    (isAuthenticated && !canLearn);

  const canWishlist =
    canLearn &&
    !course.isEnrolled;

  const wishlistLabel = wishlisted
    ? t('shopping.removeFromWishlist')
    : t('shopping.addToWishlist');



  const distribution =

    course.ratingDistribution || {

      five: 0,

      four: 0,

      three: 0,

      two: 0,

      one: 0,

    };



  const getPercentage = (

    count

  ) => {

    if (!ratingCount) {

      return 0;

    }



    return Math.round(

      (count / ratingCount) *

      100

    );

  };



  return (

    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

      <Alert

        type="error"

        message={error}

        onClose={() =>

          setError('')

        }

      />



      <Alert

        type="success"

        message={success}

      />



      <div className="grid gap-8 lg:grid-cols-3">

        {/* =====================================================

              LEFT SIDE

          ===================================================== */}



        <div className="lg:col-span-2">

          <div className="mb-6 overflow-hidden rounded-xl">

            <img

              src={getImageUrl(

                course.thumbnail

              )}

              alt={course.title}

              className="aspect-video w-full object-cover"

            />

          </div>



          <h1 className="mb-2 text-3xl font-bold text-gray-900">

            {course.title}

          </h1>



          <p className="mb-4 text-gray-600">

            By {course.instructor}

          </p>



          <div className="mb-6 flex flex-wrap gap-2">

            <span

              className={`rounded-full px-3 py-1 text-sm font-medium ${getLevelColor(

                course.level

              )}`}

            >

              {course.level}

            </span>



            <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">

              {course.category}

            </span>



            <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">

              {totalLessons} lessons

            </span>

            {/* Course Total Duration */}
            {course.totalDuration > 0 && (
              <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                {formatDuration(course.totalDuration)}
              </span>
            )}

          </div>



          {/* =====================================================

                COURSE RATING SUMMARY

            ===================================================== */}



          <div className="card mb-6">

            <h2 className="mb-6 text-xl font-semibold text-gray-900">

              Student feedback

            </h2>



            {ratingCount === 0 ? (

              <div className="py-6 text-center text-gray-500">

                <div className="mb-2 text-4xl">

                  ☆

                </div>



                <p>

                  No ratings yet.

                </p>



                <p className="text-sm">

                  Be the first student

                  to review this course!

                </p>

              </div>

            ) : (

              <div className="grid gap-6 sm:grid-cols-[150px_1fr]">

                {/* Average */}

                <div className="text-center sm:text-left">

                  <div className="text-6xl font-bold text-amber-600">

                    {courseRating.toFixed(1)}

                  </div>



                  <div className="mt-2">

                    {renderStars(

                      courseRating,
                      'text-xl'

                    )}

                  </div>



                  <p className="mt-2 text-sm font-medium text-amber-700">

                    Course Rating

                  </p>



                  <p className="mt-1 text-xs text-gray-500">

                    {ratingCount}{' '}

                    {ratingCount ===

                      1

                      ? 'rating'

                      : 'ratings'}

                  </p>

                </div>



                {/* Distribution */}

                <div className="space-y-3">

                  {[

                    {

                      star: 5,

                      count:

                        distribution.five,

                    },

                    {

                      star: 4,

                      count:

                        distribution.four,

                    },

                    {

                      star: 3,

                      count:

                        distribution.three,

                    },

                    {

                      star: 2,

                      count:

                        distribution.two,

                    },

                    {

                      star: 1,

                      count:

                        distribution.one,

                    },

                  ].map(

                    ({

                      star,

                      count,

                    }) => {

                      const percentage =

                        getPercentage(

                          count

                        );



                      return (

                        <div

                          key={star}

                          className="flex items-center gap-3"

                        >

                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">

                            <div

                              className="h-full rounded-full bg-gray-400"

                              style={{

                                width: `${percentage}%`,

                              }}

                            />

                          </div>



                          <span className="w-24 text-sm text-amber-600">

                            {'★'.repeat(

                              star

                            )}

                            {'☆'.repeat(

                              5 - star

                            )}

                          </span>



                          <span className="w-10 text-right text-sm text-primary-600">

                            {percentage}%

                          </span>

                        </div>

                      );

                    }

                  )}

                </div>

              </div>

            )}

          </div>



          {/* =====================================================

                ABOUT COURSE

            ===================================================== */}



          <div className="card mb-6">

            <h2 className="mb-3 text-lg font-semibold">

              About this course

            </h2>



            <p className="whitespace-pre-wrap text-gray-600">

              {course.description}

            </p>

          </div>



          {/* =====================================================

                COURSE CONTENT

            ===================================================== */}



          <div className="card mb-6">

            <h2 className="mb-4 text-lg font-semibold">

              Course Content

            </h2>



            <div className="space-y-4">

              {course.modules?.map(

                (module, idx) => (

                  <div

                    key={module._id}

                    className="rounded-lg border border-gray-200"

                  >

                    <div className="bg-gray-50 px-4 py-3 font-medium">

                      Module {idx + 1}:{' '}

                      {module.title}

                    </div>



                    <ul className="divide-y divide-gray-100">

                      {module.lessons?.map(

                        (

                          lesson,

                          lIdx

                        ) => (

                          <li

                            key={

                              lesson._id

                            }

                            className="flex items-center justify-between px-4 py-2 text-sm"

                          >

                            <span>

                              {lIdx +

                                1}.{' '}

                              {

                                lesson.title

                              }



                              {lesson.isFree && (

                                <span className="ml-2 rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-700">

                                  Preview

                                </span>

                              )}

                            </span>


                            {/* Duration */}
                            <span className="text-gray-400">
                              {formatDuration(lesson.duration)}
                            </span>

                          </li>

                        )

                      )}

                    </ul>

                  </div>

                )

              )}

            </div>

          </div>



          {/* =====================================================

                WRITE REVIEW

            ===================================================== */}



          {isAuthenticated &&

            course.isEnrolled && (

              <div className="card mb-6">

                <h2 className="mb-4 text-xl font-semibold">

                  {userReview

                    ? 'Your Review'

                    : 'Write a Review'}

                </h2>



                <form

                  onSubmit={

                    handleSubmitReview

                  }

                >

                  <div className="mb-4">

                    <label className="mb-2 block text-sm font-medium text-gray-700">

                      Your Rating

                    </label>



                    <div className="flex gap-1">

                      {[

                        1,

                        2,

                        3,

                        4,

                        5,

                      ].map(

                        (star) => (

                          <button

                            key={star}

                            type="button"

                            onClick={() =>

                              setRating(

                                star

                              )

                            }

                            className="text-3xl transition hover:scale-110"

                          >

                            <span

                              className={

                                star <=

                                  rating

                                  ? 'text-amber-500'

                                  : 'text-gray-300'

                              }

                            >

                              ★

                            </span>

                          </button>

                        )

                      )}

                    </div>

                  </div>



                  <div className="mb-4">

                    <label className="mb-2 block text-sm font-medium text-gray-700">

                      Your Review

                    </label>



                    <textarea

                      rows={5}

                      value={comment}

                      onChange={(e) =>

                        setComment(

                          e.target.value

                        )

                      }

                      placeholder="Share your experience with this course..."

                      className="input-field w-full"

                      maxLength={1000}

                    />



                    <p className="mt-1 text-right text-xs text-gray-400">

                      {comment.length}/1000

                    </p>

                  </div>



                  <div className="flex gap-3">

                    <button

                      type="submit"

                      disabled={

                        reviewSubmitting

                      }

                      className="btn-primary"

                    >

                      {reviewSubmitting

                        ? 'Saving...'

                        : userReview

                          ? 'Update Review'

                          : 'Submit Review'}

                    </button>



                    {userReview && (

                      <button

                        type="button"

                        onClick={

                          handleDeleteReview

                        }

                        className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"

                      >

                        Delete Review

                      </button>

                    )}

                  </div>

                </form>

              </div>

            )}



          {/* =====================================================

                REVIEWS

            ===================================================== */}



          {/* Student Reviews */}

          <div className="card">

            <h2 className="mb-6 text-xl font-semibold">
              Student Reviews
            </h2>

            {/* Error Message */}

            {reviewsError && (
              <p
                role="alert"
                className="mb-4 text-sm text-red-600"
              >
                {reviewsError}
              </p>
            )}

            {/* Reviews Loading */}

            {reviewsLoading ? (

              <div className="flex justify-center py-10">
                <LoadingSpinner />
              </div>

            ) : reviews.length === 0 ? (

              <div className="py-8 text-center text-gray-500">

                {reviewsError ? (

                  <button
                    type="button"
                    onClick={fetchReviews}
                    className="text-indigo-600 hover:underline"
                  >
                    Retry
                  </button>

                ) : (

                  <div className="flex flex-col items-center gap-3 py-8">

                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">

                      <MessageSquare
                        size={28}
                        className="text-gray-400"
                      />

                    </div>

                    <h3 className="text-base font-semibold text-gray-900">
                      No reviews yet
                    </h3>

                    <p className="text-sm text-gray-500">

                      {course.isEnrolled
                        ? 'Be the first to share your experience with this course.'
                        : 'Student reviews will appear here.'}

                    </p>

                  </div>

                )}

              </div>

            ) : (

              <>

                {/* Review Cards */}

                <div>

                  {reviews.map((review) => (

                    <ReviewCard
                      key={`${user?._id || 'guest'}-${reviewVersion}-${review._id}`}
                      review={review}
                    />

                  ))}

                </div>

                {/* Show More Reviews */}

                {hasMoreReviews && (

                  <div className="mt-6 flex justify-center">

                    <button
                      type="button"
                      onClick={loadMoreReviews}
                      disabled={loadingMoreReviews}
                      className="rounded-lg border border-indigo-600 px-6 py-3 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >

                      {loadingMoreReviews
                        ? 'Loading...'
                        : 'Show more reviews'}

                    </button>

                  </div>

                )}

              </>

            )}

          </div>
        </div>

        {/* =====================================================
      RIGHT SIDE — PURCHASE CARD
  ===================================================== */}

        <div>

          <div className="sticky top-24 card">

            {/* Course Price */}

            {!course.isEnrolled && (

              <div className="mb-4 text-3xl font-bold text-primary-600">

                {course.price === 0
                  ? t('shopping.free')
                  : formatPrice(course.price)}

              </div>

            )}


            {/* Already Enrolled */}

            {course.isEnrolled ? (

              <div>

                <p className="mb-4 text-sm font-semibold text-green-600">
                  ✓ {t('shopping.alreadyEnrolled')}
                </p>

                <Link
                  to={`/learn/${course._id}`}
                  className="btn-primary block w-full text-center"
                >
                  {t('learning.continueLearning')}
                </Link>

              </div>

            ) : (

              <div className="space-y-3">

                {/* Main Action and Wishlist */}

                <div className="flex items-stretch gap-2">

                  {/* Free Course */}

                  {course.price === 0 ? (

                    <button
                      type="button"
                      onClick={handleFreeEnroll}
                      disabled={purchaseDisabled}
                      className="btn-primary flex min-h-12 flex-1 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {enrolling ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        t('shopping.enrollFree')
                      )}
                    </button>

                  ) : inCart ? (

                    /* Already Added to Cart */

                    <Link
                      to="/cart"
                      className="btn-primary flex min-h-12 flex-1 items-center justify-center"
                    >
                      {t('shopping.goToCart')}
                    </Link>

                  ) : (

                    /* Add to Cart */

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={purchaseDisabled}
                      className="btn-primary flex min-h-12 flex-1 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {shoppingPending ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        t('shopping.addToCart')
                      )}
                    </button>

                  )}


                  {/* Wishlist Heart */}

                  {canWishlist && (
                    <button
                      type="button"
                      onClick={handleToggleWishlist}
                      disabled={shoppingDisabled}
                      aria-label={
                        inCart
                          ? t('shopping.moveToWishlist')
                          : wishlistLabel
                      }
                      aria-pressed={wishlisted}
                      title={
                        inCart
                          ? t('shopping.moveToWishlist')
                          : wishlistLabel
                      }
                      className={`flex w-12 shrink-0 items-center justify-center rounded-lg border border-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 ${wishlisted
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'bg-white text-indigo-600'
                        }`}
                    >
                      <FiHeart
                        size={23}
                        fill={wishlisted ? 'currentColor' : 'none'}
                      />
                    </button>
                  )}

                </div>


                {/* Buy Now — Razorpay Payment */}

                {course.price > 0 && (
                  <button
                    type="button"
                    onClick={handlePayment}
                    disabled={purchaseDisabled}
                    className="flex min-h-12 w-full items-center justify-center rounded-lg border border-indigo-600 px-4 py-3 font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {enrolling ? (
                      <LoadingSpinner size="sm" />
                    ) : paymentPending ? (
                      t('shopping.paymentUnderReview', {
                        defaultValue: 'Payment under review',
                      })
                    ) : (
                      t('shopping.buyNow')
                    )}
                  </button>
                )}

              </div>

            )}


            {/* Existing Rating in Purchase Card */}

            {ratingCount > 0 && (

              <div className="mt-5 border-t border-gray-200 pt-5">

                <div className="flex items-center gap-2">

                  <span className="text-lg font-bold text-gray-900">
                    {courseRating.toFixed(1)}
                  </span>

                  {renderStars(courseRating)}

                </div>

                <p className="mt-1 text-xs text-gray-500">

                  {t('shopping.ratings', {
                    count: ratingCount,
                  })}

                </p>

              </div>

            )}


            {/* Course Benefits */}

            <ul className="mt-6 space-y-2 text-sm text-gray-600">

              <li>
                ✓ {t('shopping.lifetimeAccess')}
              </li>

              <li>
                ✓ {t('shopping.progressTracking')}
              </li>

            </ul>

          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseDetail;