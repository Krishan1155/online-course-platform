import { Link } from 'react-router-dom';
import { FiShoppingCart } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';

import ShoppingDropdown from './ShoppingDropdown';

import { useShopping } from '../../context/ShoppingContext';

import {
    getImageUrl,
    formatPrice,
} from '../../utils/helpers';


const CartDropdown = () => {

    const { t } = useTranslation();

    const {
        cart,
        cartCount,
        cartTotal,
        loading,
        initialized,
        error,
        refreshShopping,
    } = useShopping();


    return (
        <ShoppingDropdown
            icon={FiShoppingCart}
            count={cartCount}
            label={t('shopping.cart')}
            to="/cart"
            showCount={true}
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

                    ) : cart.length === 0 ? (

                        /* Empty Cart */

                        <div className="p-6 text-center">

                            <p className="mb-3 text-sm text-gray-500">
                                {t('shopping.emptyCart')}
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

                            {/* Cart Courses */}

                            <div className="max-h-[360px] divide-y divide-gray-100 overflow-y-auto">

                                {cart.map((course) => (

                                    <Link
                                        key={course._id}
                                        to={`/courses/${course._id}`}
                                        onClick={close}
                                        className="flex gap-3 p-3 transition-colors hover:bg-gray-50"
                                    >

                                        <img
                                            src={getImageUrl(course.thumbnail)}
                                            alt={course.title}
                                            loading="lazy"
                                            className="h-16 w-16 shrink-0 rounded object-cover"
                                        />


                                        <div className="min-w-0 flex-1">

                                            <h4 className="line-clamp-2 text-sm font-bold text-gray-900">
                                                {course.title}
                                            </h4>

                                            <p className="mt-1 truncate text-xs text-gray-500">
                                                {course.instructor}
                                            </p>

                                            <p className="mt-1 text-sm font-bold text-gray-900">
                                                {course.price === 0
                                                    ? t('shopping.free')
                                                    : formatPrice(course.price)}
                                            </p>

                                        </div>

                                    </Link>

                                ))}

                            </div>


                            {/* Cart Footer */}

                            <div className="border-t border-gray-200 p-3">

                                <p className="mb-3 text-lg font-bold text-gray-900">
                                    {t('shopping.total')}: {formatPrice(cartTotal)}
                                </p>

                                <Link
                                    to="/cart"
                                    onClick={close}
                                    className="block w-full rounded-md bg-indigo-600 py-2.5 text-center text-sm font-bold text-white hover:bg-indigo-700"
                                >
                                    {t('shopping.goToCart')}
                                </Link>

                            </div>

                        </>

                    )}

                </>

            )}

        </ShoppingDropdown>
    );
};

export default CartDropdown;