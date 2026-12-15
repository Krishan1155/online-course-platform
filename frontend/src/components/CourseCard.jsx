import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import {
  Heart,
  Star
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useShopping } from '../context/ShoppingContext';

import {
  formatPrice,
  getImageUrl,
  getLevelColor,
  formatDuration,
} from '../utils/helpers';



// ---> Course Card

const CourseCard = ({ course }) => {

  const { canLearn, isAuthenticated } = useAuth();

  const { t } = useTranslation();

  const {
    isInCart,
    isWishlisted,
    isPending,
    addToCart,
    toggleWishlist,
    moveToWishlist,
    initialized,
    loading,
  } = useShopping();

  const [error, setError] = useState('');

  const rating = Number(course.ratingAverage || 0);

  const ratingCount = Number(course.ratingCount || 0);

  const inCart = isInCart(course._id);

  const wishlisted = isWishlisted(course._id);

  const pending = isPending(course._id);

  const disabled = loading || !initialized || pending;

  const canWishlist = canLearn && !course.isEnrolled;

  const canPurchase = (!isAuthenticated || canLearn) && !course.isEnrolled;

  const courseUrl = `/courses/${course._id}`;


  // ---> Automatically hide error after 3 seconds

  useEffect(() => {

    if (!error) return;

    const timer = setTimeout(() => {
      setError('');
    }, 3000);

    return () => clearTimeout(timer);

  }, [error]);


  // ---> Handle Wishlist

  const handleWishlist = async () => {

    if (!canWishlist || disabled) return;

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
        err.message ||
        t('shopping.actionFailed')
      );

    }
  };

  // ---> Handle Add to Cart

  const handleAddToCart = async () => {

    if (!canPurchase || disabled) return;

    setError('');

    try {

      await addToCart(course);

    } catch (err) {

      setError(
        err.message ||
        t('shopping.actionFailed')
      );
    }
  };


  const wishlistLabel = wishlisted
    ? t('shopping.removeFromWishlist')
    : t('shopping.addToWishlist');


  return (
    <article
      className="group relative flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 transition-colors duration-200 hover:bg-gray-50"
    >

      {/* Thumbnail */}

      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-100">

        <Link
          to={courseUrl}
          className="block h-full w-full"
        >
          {course.thumbnail && (
            <img
              src={getImageUrl(course.thumbnail)}
              alt={course.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          )}
        </Link>


        {/* Course Level */}

        <span
          className={`pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold capitalize shadow-sm ${getLevelColor(
            course.level
          )}`}
        >
          {t(`shopping.levels.${course.level}`, {
            defaultValue: course.level,
          })}
        </span>


        {/* Wishlist Button — Students Only */}

        {canWishlist && (
          <button
            type="button"
            onClick={handleWishlist}
            disabled={disabled}
            title={
              inCart
                ? t('shopping.moveToWishlist')
                : wishlistLabel
            }
            aria-label={
              inCart
                ? t('shopping.moveToWishlist')
                : wishlistLabel
            }
            aria-pressed={wishlisted}
            className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-indigo-600 bg-white text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed"
          >
            <Heart
              size={17}
              strokeWidth={1.7}
              fill={wishlisted ? 'currentColor' : 'none'}
            />
          </button>
        )}
      </div>


      {/* Course Content */}

      <div className="flex flex-1 flex-col pt-4">

        {/* Category */}

        {course.category && (
          <p className="mb-1 truncate text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {course.category}
          </p>
        )}


        {/* Course Title */}

        <Link to={courseUrl}>
          <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-bold leading-snug text-gray-900 transition-colors hover:text-indigo-600">
            {course.title}
          </h3>
        </Link>


        {/* Instructor */}

        <p className="mt-2 truncate text-xs text-gray-500">
          {course.instructor}
        </p>


        {/* Course Rating */}

        <div className="mb-2 mt-4 flex flex-wrap items-center gap-1.5">

          {ratingCount > 0 ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded border border-gray-200 px-2 py-1 text-xs text-gray-600">

                <Star
                  size={13}
                  className="fill-amber-500 text-amber-500"
                />

                {rating.toFixed(1)}

              </span>

              <span className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-500">
                {t('shopping.ratingCount', {
                  count: ratingCount,
                  defaultValue: '{{count}} ratings',
                })}
              </span>
            </>
          ) : (
            <span className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-500">
              {t('shopping.noRatings')}
            </span>
          )}

        </div>


        {/* Course Information */}

        <p className="mb-4 mt-2 text-xs text-gray-500">
          {t('shopping.lessons', {
            count: course.totalLessons || 0,
          })}

          {' · '}

          {formatDuration(course.totalDuration)}
        </p>


        {/* Error Message */}

        {error && (
          <div
            role="alert"
            className="mb-3 rounded-md bg-red-50 p-2 text-xs text-red-600"
          >
            {error}
          </div>
        )}


        {/* Price and Cart Button */}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">

          {course.isEnrolled && canLearn ? (

            <span className="text-sm font-semibold text-green-600">
              ✓ {t('shopping.alreadyEnrolled', {
                defaultValue: 'Already enrolled',
              })}
            </span>

          ) : (

            <span className="text-lg font-bold text-gray-900">
              {course.price === 0
                ? t('shopping.free')
                : formatPrice(course.price)}
            </span>

          )}

          {course.isEnrolled && canLearn ? (

            <Link
              to={`/learn/${course._id}`}
              className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              {t('shopping.startLearning', {
                defaultValue: 'Start learning',
              })}
            </Link>

          ) : canPurchase ? (

            inCart ? (

              <Link
                to="/cart"
                className="inline-flex items-center justify-center rounded-lg border border-indigo-600 px-4 py-2.5 text-sm font-bold text-indigo-600 transition-colors hover:bg-indigo-50"
              >
                {t('shopping.goToCart')}
              </Link>

            ) : (

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={disabled}
                className="inline-flex items-center justify-center rounded-lg border border-indigo-600 px-4 py-2.5 text-sm font-bold text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending
                  ? t('shopping.processing')
                  : t('shopping.addToCart')}
              </button>

            )

          ) : null}

        </div>

      </div>

    </article>
  );
};

export default CourseCard;