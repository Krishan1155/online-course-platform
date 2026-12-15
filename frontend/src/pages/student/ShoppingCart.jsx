import { useState, useRef } from 'react';
import {
    Link,
    useNavigate,
} from 'react-router-dom';

import { useTranslation } from 'react-i18next';

import {
    FiShoppingCart,
    FiLock,
    FiStar,
} from 'react-icons/fi';

import { useAuth } from '../../context/AuthContext';
import { useShopping } from '../../context/ShoppingContext';

import LoadingSpinner from '../../components/LoadingSpinner';

import {
    getImageUrl,
    formatPrice,
    formatDuration,
} from '../../utils/helpers';

import api from '../../api/axios';


const ShoppingCart = () => {

    const { t } = useTranslation();

    const navigate = useNavigate();

    const { isAuthenticated, canLearn } = useAuth();

    const {
        cart,
        cartCount,
        cartTotal,
        loading,
        initialized,
        error,
        isPending,
        removeFromCart,
        moveToWishlist,
        refreshShopping,
        removePurchasedCourses,
    } = useShopping();

    const [actionError, setActionError] = useState('');

    const [checkingOut, setCheckingOut] = useState(false);
    const [paymentPending, setPaymentPending] = useState(false);

    const checkoutLock = useRef(false);


    // ---> Remove Course

    const handleRemove = async (courseId) => {

        setActionError('');

        try {

            await removeFromCart(courseId);

        } catch (err) {

            setActionError(
                err.message || t('shopping.actionFailed')
            );
        }
    };


    // ---> Move Course to Wishlist

    const handleMoveToWishlist = async (courseId) => {

        setActionError('');

        try {

            await moveToWishlist(courseId);

        } catch (err) {

            setActionError(
                err.message || t('shopping.actionFailed')
            );
        }
    };


    // ---> Checkout

    const handleCheckout = async () => {
        if (!isAuthenticated) {
            navigate('/login', {
                state: { from: '/cart' },
            });

            return;
        }

        if (
            !canLearn ||
            checkoutLock.current ||
            paymentPending ||
            !initialized ||
            cart.length === 0 ||
            cart.some((course) => isPending(course._id))
        ) {
            return;
        }

        checkoutLock.current = true;

        setCheckingOut(true);
        setActionError('');

        const releaseCheckout = () => {
            checkoutLock.current = false;
            setCheckingOut(false);
        };

        let verificationStarted = false;

        try {
            // 1. Create checkout order
            const { data } = await api.post(
                '/payments/cart/create-order'
            );

            const orderData = data.data;

            // 2. Free-only checkout
            if (orderData.requiresPayment === false) {

                removePurchasedCourses(
                    orderData.enrolledCourseIds
                );

                releaseCheckout();

                navigate('/my-courses', {
                    replace: true,
                });

                return;
            }

            // 3. Check Razorpay availability
            if (!window.Razorpay) {
                throw new Error(
                    t('shopping.paymentGatewayUnavailable', {
                        defaultValue:
                            'Payment gateway is unavailable. Please try again.',
                    })
                );
            }

            // 4. Configure Razorpay
            const options = {
                key: orderData.keyId,
                amount: orderData.amount,
                currency: orderData.currency,

                name: 'Course Platform',

                description: orderData.courseTitle,

                order_id: orderData.orderId,

                theme: {
                    color: '#4f46e5',
                },

                // 5. Verify successful payment
                handler: async (response) => {
                    verificationStarted = true;

                    try {
                        const { data: verification } = await api.post(
                            '/payments/verify',
                            {
                                razorpay_order_id:
                                    response.razorpay_order_id,

                                razorpay_payment_id:
                                    response.razorpay_payment_id,

                                razorpay_signature:
                                    response.razorpay_signature,

                                paymentId: orderData.paymentId,
                            }
                        );

                        // Payment and enrollment completed
                        if (
                            verification.success &&
                            verification.data?.fulfillmentStatus === 'completed'
                        ) {

                            removePurchasedCourses(
                                verification.data.enrolledCourseIds
                            );

                            navigate('/my-courses', {
                                replace: true,
                            });

                            return;
                        }

                        // Payment received but enrollment pending
                        setPaymentPending(true);

                        setActionError(
                            verification.message ||
                            t('shopping.paymentPending', {
                                defaultValue:
                                    'Payment received. Enrollment is pending. Please do not pay again.',
                            })
                        );

                    } catch (err) {
                        // Payment may already have been captured.
                        // Never ask the student to pay again.
                        setPaymentPending(true);

                        setActionError(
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

                // 6. Handle closing the payment popup
                modal: {
                    ondismiss: () => {
                        if (!verificationStarted) {
                            releaseCheckout();
                        }
                    },
                },
            };

            const razorpay = new window.Razorpay(options);

            // 7. Handle failed payment attempts
            razorpay.on('payment.failed', () => {
                setActionError(
                    t('shopping.paymentFailed', {
                        defaultValue:
                            'Payment failed. Please check your payment details.',
                    })
                );

                // Keep checkout locked while the popup is open.
                // Razorpay may allow retrying inside the popup.
            });

            // 8. Open Razorpay Checkout
            razorpay.open();

            // Keep the checkout locked until the popup closes
            // or payment verification completes.
            return;

        } catch (err) {
            setActionError(
                err.response?.data?.message ||
                err.message ||
                t('shopping.actionFailed')
            );

            releaseCheckout();
        }
    };


    return (
        <div className="mx-auto min-h-[70vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

            {/* Page Heading */}

            <h1 className="mb-8 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
                {t('shopping.cart')}
            </h1>


            {/* Loading State */}

            {loading ? (

                <div className="flex justify-center py-24">
                    <LoadingSpinner size="lg" />
                </div>

            ) : !initialized ? (

                /* Initialization Error */

                <div className="py-16 text-center">

                    <p role="alert" className="mb-4 text-red-600">
                        {error || t('shopping.actionFailed')}
                    </p>

                    <button
                        type="button"
                        onClick={refreshShopping}
                        className="btn-primary"
                    >
                        {t('shopping.retry')}
                    </button>

                </div>

            ) : (

                <>

                    {/* Course Count */}

                    <h2 className="mb-3 text-base font-bold text-gray-900">

                        {t('shopping.coursesInCart', {
                            count: cartCount,
                        })}

                    </h2>


                    {/* Action Error */}

                    {actionError && (

                        <div
                            role="alert"
                            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                        >
                            {actionError}
                        </div>

                    )}


                    {/* Empty Cart */}

                    {cart.length === 0 ? (

                        <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white px-6 py-20 text-center shadow-sm">

                            <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-indigo-50">

                                <FiShoppingCart className="h-12 w-12 text-indigo-400" />

                            </div>

                            <h2 className="mb-2 text-xl font-bold text-gray-900">
                                {t('shopping.emptyCart')}
                            </h2>

                            <p className="mb-6 text-sm text-gray-500">
                                {t('shopping.emptyCartDescription')}
                            </p>

                            <Link
                                to="/courses"
                                className="inline-flex items-center justify-center gap-2 font-medium text-indigo-600 transition-colors hover:text-indigo-800"
                            >
                                <span aria-hidden="true">←</span>
                                {t('shopping.exploreMoreCourses')}
                            </Link>

                        </div>

                    ) : (

                        /* Shopping Cart Layout */

                        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">


                            {/* LEFT SIDE — Cart Courses */}

                            <div className="divide-y divide-gray-200 border-t border-gray-200">

                                {cart.map((course) => {

                                    const pending = isPending(course._id);

                                    return (

                                        <div
                                            key={course._id}
                                            className="flex flex-wrap gap-4 py-5 sm:flex-nowrap"
                                        >

                                            {/* Course Thumbnail */}

                                            <Link
                                                to={`/courses/${course._id}`}
                                                className="shrink-0"
                                            >

                                                <div className="aspect-video w-28 overflow-hidden rounded-md bg-gray-100 sm:w-40">

                                                    {course.thumbnail && (

                                                        <img
                                                            src={getImageUrl(course.thumbnail)}
                                                            alt={course.title}
                                                            loading="lazy"
                                                            className="h-full w-full object-cover"
                                                        />

                                                    )}

                                                </div>

                                            </Link>


                                            {/* Course Information */}

                                            <div className="min-w-0 flex-1">

                                                <Link
                                                    to={`/courses/${course._id}`}
                                                    className="line-clamp-2 text-base font-bold text-gray-900 transition-colors hover:text-indigo-600"
                                                >
                                                    {course.title}
                                                </Link>


                                                {/* Instructor */}

                                                <p className="mt-1 text-xs text-gray-500">

                                                    {t('learning.byInstructor', {
                                                        name: course.instructor,
                                                    })}

                                                </p>


                                                {/* Rating */}

                                                <div className="mt-2 flex flex-wrap items-center gap-1.5">

                                                    {course.ratingCount > 0 ? (

                                                        <>

                                                            <span className="text-sm font-bold text-amber-700">

                                                                {Number(
                                                                    course.ratingAverage || 0
                                                                ).toFixed(1)}

                                                            </span>

                                                            <div
                                                                className="flex items-center gap-0.5"
                                                                aria-hidden="true"
                                                            >

                                                                {[1, 2, 3, 4, 5].map((star) => (

                                                                    <FiStar
                                                                        key={star}
                                                                        className={`h-3.5 w-3.5 ${star <= Math.round(
                                                                            course.ratingAverage || 0
                                                                        )
                                                                            ? 'fill-amber-500 text-amber-500'
                                                                            : 'text-gray-300'
                                                                            }`}
                                                                    />

                                                                ))}

                                                            </div>

                                                            <span className="text-xs text-gray-500">

                                                                ({course.ratingCount})

                                                            </span>

                                                        </>

                                                    ) : (

                                                        <span className="text-xs text-gray-400">

                                                            {t('shopping.noRatings')}

                                                        </span>

                                                    )}

                                                </div>


                                                {/* Course Details */}

                                                <p className="mt-2 text-xs text-gray-500">

                                                    {t(`shopping.levels.${course.level}`, {
                                                        defaultValue: course.level,
                                                    })}

                                                    {' · '}

                                                    {t('shopping.lessons', {
                                                        count: course.totalLessons || 0,
                                                    })}

                                                    {' · '}

                                                    {formatDuration(course.totalDuration)}

                                                </p>


                                                {/* Cart Actions */}

                                                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">

                                                    <button
                                                        type="button"
                                                        disabled={
                                                            pending ||
                                                            checkingOut ||
                                                            paymentPending
                                                        }
                                                        onClick={() =>
                                                            handleRemove(course._id)
                                                        }
                                                        className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                                                    >
                                                        {t('shopping.remove')}
                                                    </button>


                                                    {/* Wishlist — Students and Admins */}

                                                    {canLearn && (

                                                        <button
                                                            type="button"
                                                            disabled={
                                                                pending ||
                                                                checkingOut ||
                                                                paymentPending
                                                            }
                                                            onClick={() =>
                                                                handleMoveToWishlist(course._id)
                                                            }
                                                            className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                                                        >
                                                            {t('shopping.moveToWishlist')}
                                                        </button>

                                                    )}

                                                    {pending && (

                                                        <span className="text-xs text-gray-500">
                                                            {t('shopping.processing')}
                                                        </span>

                                                    )}

                                                </div>

                                            </div>


                                            {/* Course Price */}

                                            <div className="shrink-0 text-right">

                                                <p className="text-base font-bold text-indigo-600">

                                                    {course.price === 0
                                                        ? t('shopping.free')
                                                        : formatPrice(course.price)}

                                                </p>

                                            </div>

                                        </div>

                                    );
                                })}

                            </div>


                            {/* RIGHT SIDE — Order Summary */}

                            <aside className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">

                                <p className="mb-2 text-sm font-semibold text-gray-500">
                                    {t('shopping.total')}:
                                </p>

                                <p className="mb-5 text-3xl font-extrabold text-gray-900">
                                    {formatPrice(cartTotal)}
                                </p>


                                {/* Checkout Button */}

                                <button
                                    type="button"
                                    onClick={handleCheckout}
                                    disabled={
                                        checkingOut ||
                                        paymentPending ||
                                        (isAuthenticated && !canLearn) ||
                                        cart.some((course) =>
                                            isPending(course._id)
                                        )
                                    }
                                    aria-busy={checkingOut}
                                    className="w-full rounded-lg bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {checkingOut
                                        ? t('shopping.processing')
                                        : paymentPending
                                            ? t('shopping.paymentUnderReview', {
                                                defaultValue: 'Payment under review',
                                            })
                                            : isAuthenticated
                                                ? t('shopping.checkout')
                                                : t('shopping.loginToCheckout')}
                                </button>


                                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">

                                    <FiLock className="h-3.5 w-3.5" />

                                    {t('shopping.secureCheckout')}

                                </div>


                                <Link
                                    to="/courses"
                                    className="mt-5 block border-t border-gray-200 pt-4 text-center text-sm font-semibold text-indigo-600 hover:underline"
                                >
                                    {t('shopping.keepShopping')}
                                </Link>

                            </aside>

                        </div>

                    )}

                </>

            )
            }

        </div >
    );
};

export default ShoppingCart;