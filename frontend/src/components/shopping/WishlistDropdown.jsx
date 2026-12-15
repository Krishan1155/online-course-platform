import { Link } from 'react-router-dom';
import { FiHeart } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import ShoppingDropdown from './ShoppingDropdown';

import { useShopping } from '../../context/ShoppingContext';

import {
    getImageUrl,
    formatPrice,
} from '../../utils/helpers';


const WishlistDropdown = () => {

    const { t } = useTranslation();

    const {
        wishlist,
        wishlistCount,
        addToCart,
        isPending,
        loading,
        initialized,
        error,
        refreshShopping,
    } = useShopping();


    const handleAddToCart = async (course) => {

        try {

            await addToCart(course);

        } catch {

            // Error is already managed by ShoppingContext.

        }
    };


    return (
        <ShoppingDropdown
            icon={FiHeart}
            count={wishlistCount}
            label={t('shopping.wishlist')}
            to="/my-courses?tab=wishlist"
            showCount={false}
        >

            {({ close }) => (

                <>

                    {/* Loading State */}

                    {loading ? (

                        <div className="p-6 text-center text-sm text-gray-500">
                            {t('shopping.loading')}
                        </div>

                    ) : !initialized ? (

                        <div className="p-5 text-center">

                            <p className="text-sm text-red-600">
                                {error || t('shopping.actionFailed')}
                            </p>

                            <button
                                type="button"
                                onClick={refreshShopping}
                                className="mt-3 font-semibold text-indigo-600"
                            >
                                {t('shopping.retry')}
                            </button>

                        </div>

                    ) : wishlist.length === 0 ? (

                        /* Empty Wishlist */

                        <div className="p-6 text-center">

                            <p className="mb-3 text-sm text-gray-500">
                                {t('shopping.emptyWishlist')}
                            </p>

                            <Link
                                to="/courses"
                                onClick={close}
                                className="text-sm font-bold text-indigo-600 hover:text-indigo-700"
                            >
                                {t('shopping.exploreCourses')}
                            </Link>

                        </div>

                    ) : (

                        <>

                            {/* Wishlist Courses */}

                            <div className="max-h-[360px] divide-y divide-gray-100 overflow-y-auto">

                                {wishlist.map((course) => (

                                    <div
                                        key={course._id}
                                        className="flex gap-3 p-3"
                                    >

                                        <Link
                                            to={`/courses/${course._id}`}
                                            onClick={close}
                                            className="shrink-0"
                                        >

                                            <img
                                                src={getImageUrl(course.thumbnail)}
                                                alt={course.title}
                                                loading="lazy"
                                                className="h-16 w-16 rounded object-cover"
                                            />

                                        </Link>


                                        <div className="min-w-0 flex-1">

                                            <Link
                                                to={`/courses/${course._id}`}
                                                onClick={close}
                                                className="line-clamp-2 text-sm font-bold text-gray-900 hover:text-indigo-600"
                                            >
                                                {course.title}
                                            </Link>

                                            <p className="mt-1 truncate text-xs text-gray-500">
                                                {course.instructor}
                                            </p>

                                            <p className="mt-1 text-sm font-bold text-gray-900">
                                                {course.price === 0
                                                    ? t('shopping.free')
                                                    : formatPrice(course.price)}
                                            </p>


                                            {/* Move Wishlist Course to Cart */}

                                            <button
                                                type="button"
                                                disabled={isPending(course._id)}
                                                onClick={() =>
                                                    handleAddToCart(course)
                                                }
                                                className="mt-2 w-full rounded-md border border-indigo-600 px-3 py-2 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-50 disabled:opacity-50"
                                            >
                                                {isPending(course._id)
                                                    ? t('shopping.processing')
                                                    : t('shopping.addToCart')}
                                            </button>

                                        </div>

                                    </div>

                                ))}

                            </div>


                            {/* Wishlist Footer */}

                            <div className="border-t border-gray-200 p-3">

                                {error && (
                                    <p
                                        role="alert"
                                        className="mb-2 text-xs text-red-600"
                                    >
                                        {error}
                                    </p>
                                )}

                                <Link
                                    to="/my-courses?tab=wishlist"
                                    onClick={close}
                                    className="block w-full rounded-md bg-indigo-600 py-2.5 text-center text-sm font-bold text-white hover:bg-indigo-700"
                                >
                                    {t('shopping.goToWishlist')}
                                </Link>

                            </div>

                        </>

                    )}

                </>

            )}

        </ShoppingDropdown>
    );
};

export default WishlistDropdown;