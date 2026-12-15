import {
    createContext,
    useContext,
    useEffect,
    useState,
    useRef,
} from 'react';

import { useAuth } from './AuthContext';
import api from '../api/axios';

const ShoppingContext = createContext(null);

const GUEST_CART_KEY = 'guest_cart';


// ---> Read Visitor Cart

const getGuestCart = () => {
    try {
        const items = JSON.parse(
            localStorage.getItem(GUEST_CART_KEY) || '[]'
        );

        return Array.isArray(items)
            ? items.filter(
                (item) => item && typeof item._id === 'string'
            )
            : [];

    } catch {
        return [];
    }
};


// ---> Save Visitor Cart

const saveGuestCart = (courses) => {
    localStorage.setItem(
        GUEST_CART_KEY,
        JSON.stringify(courses)
    );
};


// ---> Prevent Duplicate Courses

const addUniqueCourse = (courses, course) => {
    if (courses.some((item) => item._id === course._id)) {
        return courses;
    }

    return [course, ...courses];
};


// ---> Shopping Provider

export const ShoppingProvider = ({ children }) => {
    const { user } = useAuth();

    // Reset shopping state when the account changes.
    return (
        <ShoppingState
            key={user?._id || 'guest'}
            userId={user?._id}
        >
            {children}
        </ShoppingState>
    );
};


const ShoppingState = ({ children, userId }) => {

    const [cart, setCart] = useState(
        () => userId ? [] : getGuestCart()
    );

    const [wishlist, setWishlist] = useState([]);

    const [loading, setLoading] = useState(Boolean(userId));

    const [error, setError] = useState('');

    const [initialized, setInitialized] = useState(!userId);

    const [pendingIds, setPendingIds] = useState([]);

    const [reloadKey, setReloadKey] = useState(0);

    const pendingRef = useRef(new Set());

    const mountedRef = useRef(false);

    // Prevent a pending wishlist action from restoring a purchased course.
    const purchasedRef = useRef(new Set());

    const guestCartRef = useRef(
        userId ? [] : getGuestCart()
    );


    // ---> Initialize Shopping Data

    useEffect(() => {
        mountedRef.current = true;

        let active = true;

        const controller = new AbortController();

        const initializeShopping = async () => {

            if (!userId) {
                return;
            }

            setLoading(true);
            setInitialized(false);
            setError('');

            try {

                const guestCart = getGuestCart();

                let cartResponse;
                let wishlistResponse;

                if (guestCart.length > 0) {

                    // Merge visitor cart after login

                    const courseIds = [
                        ...new Set(
                            guestCart.map((course) => course._id)
                        ),
                    ];

                    cartResponse = await api.post(
                        '/cart/merge',
                        { courseIds },
                        { signal: controller.signal }
                    );

                    if (!active) return;

                    // Remove visitor cart only after successful merge

                    localStorage.removeItem(GUEST_CART_KEY);

                    // Fetch wishlist AFTER merge because merge
                    // may remove courses from wishlist.

                    wishlistResponse = await api.get('/wishlist', {
                        signal: controller.signal,
                    });

                } else {

                    // Fetch both collections in parallel

                    [cartResponse, wishlistResponse] =
                        await Promise.all([
                            api.get('/cart', {
                                signal: controller.signal,
                            }),

                            api.get('/wishlist', {
                                signal: controller.signal,
                            }),
                        ]);
                }

                if (!active) return;

                setCart(cartResponse.data.data);

                setWishlist(wishlistResponse.data.data);

                setInitialized(true);

            } catch (err) {

                if (!active) return;

                setError(
                    err.response?.data?.message ||
                    'Failed to load shopping data'
                );

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        };

        initializeShopping();

        return () => {
            active = false;
            mountedRef.current = false;
            controller.abort();
        };

    }, [userId, reloadKey]);


    // ---> Check Cart and Wishlist

    const isInCart = (courseId) => {
        return cart.some(
            (course) => course._id === courseId
        );
    };

    const isWishlisted = (courseId) => {
        return wishlist.some(
            (course) => course._id === courseId
        );
    };

    const isPending = (courseId) => {
        return pendingIds.includes(courseId);
    };


    // ---> Prevent Repeated Requests for Same Course

    const runAction = async (courseId, action) => {

        if (!initialized || loading) {
            throw new Error('Shopping data is not ready');
        }

        if (pendingRef.current.has(courseId)) {
            return;
        }

        pendingRef.current.add(courseId);

        setPendingIds((prev) => [...prev, courseId]);

        setError('');

        try {

            return await action();

        } catch (err) {

            const message =
                err.response?.data?.message ||
                (!err.response && err.request
                    ? 'Unable to connect to the server. Please try again.'
                    : err.message) ||
                'Something went wrong';

            if (mountedRef.current) {
                setError(message);
            }

            throw new Error(message);

        } finally {

            pendingRef.current.delete(courseId);

            if (mountedRef.current) {
                setPendingIds((prev) =>
                    prev.filter((id) => id !== courseId)
                );
            }
        }
    };


    // ---> Add Course to Cart

    const addToCart = async (course) => {

        return runAction(course._id, async () => {

            // Visitor

            if (!userId) {

                const updatedCart = addUniqueCourse(
                    guestCartRef.current,
                    course
                );

                if (updatedCart.length > 100) {
                    throw new Error('Your cart is full');
                }

                saveGuestCart(updatedCart);

                guestCartRef.current = updatedCart;

                setCart(updatedCart);

                return;
            }


            // Logged-in User

            const { data } = await api.put(
                `/cart/${course._id}`
            );

            if (!mountedRef.current) return;

            setCart((prev) =>
                addUniqueCourse(prev, data.data)
            );

            // Automatically remove from wishlist

            setWishlist((prev) =>
                prev.filter(
                    (item) => item._id !== course._id
                )
            );
        });
    };


    // ---> Remove Course from Cart

    const removeFromCart = async (courseId) => {

        return runAction(courseId, async () => {

            // Visitor

            if (!userId) {

                const updatedCart =
                    guestCartRef.current.filter(
                        (course) => course._id !== courseId
                    );

                saveGuestCart(updatedCart);

                guestCartRef.current = updatedCart;

                setCart(updatedCart);

                return;
            }


            // Logged-in User

            await api.delete(`/cart/${courseId}`);

            if (!mountedRef.current) return;

            setCart((prev) =>
                prev.filter(
                    (course) => course._id !== courseId
                )
            );
        });
    };


    // ---> Replace only the affected course (preserve other concurrent actions)
    const replaceCourse = (courses, courseId, replacement) => {
        const exists = courses.some((item) => item._id === courseId);
        if (!replacement) {
            return courses.filter((item) => item._id !== courseId);
        }
        return exists
            ? courses.map((item) => item._id === courseId ? replacement : item)
            : [replacement, ...courses];
    };

    const canUpdateCourse = (courseId) =>
        mountedRef.current && !purchasedRef.current.has(String(courseId));

    // ---> Best-effort reconciliation after an uncertain API failure
    const reconcileCourse = async (courseId, err, includeCart = false) => {
        const status = err.response?.status;
        if (status && status < 500 && status !== 408) return;
        if (!canUpdateCourse(courseId)) return;

        try {
            const [wishlistResponse, cartResponse] = await Promise.all([
                api.get('/wishlist', { timeout: 10000 }),
                includeCart ? api.get('/cart', { timeout: 10000 }) : Promise.resolve(null),
            ]);

            if (!canUpdateCourse(courseId)) return;

            const savedCourse = wishlistResponse.data.data.find(
                (item) => item._id === courseId
            );
            setWishlist((prev) => replaceCourse(prev, courseId, savedCourse));

            if (cartResponse) {
                const savedCartCourse = cartResponse.data.data.find(
                    (item) => item._id === courseId
                );
                setCart((prev) => replaceCourse(prev, courseId, savedCartCourse));
            }
        } catch {
            throw new Error('Unable to confirm the change. Refresh the page when your connection is restored.');
        }
    };

    // ---> Add Course to Wishlist (Optimistic)
    const addToWishlist = async (course) => {
        if (!userId) throw new Error('Please log in first');
        const courseId = course._id;

        return runAction(courseId, async () => {
            if (!canUpdateCourse(courseId)) return;
            const previousCourse = wishlist.find((item) => item._id === courseId);
            setWishlist((prev) => addUniqueCourse(prev, course));

            try {
                const { data } = await api.put(`/wishlist/${courseId}`, undefined, { timeout: 10000 });
                if (!canUpdateCourse(courseId)) return;
                setWishlist((prev) => replaceCourse(prev, courseId, data.data));
            } catch (err) {
                if (canUpdateCourse(courseId)) {
                    setWishlist((prev) => replaceCourse(prev, courseId, previousCourse));
                    await reconcileCourse(courseId, err);
                }
                throw err;
            }
        });
    };

    // ---> Remove Course from Wishlist (Optimistic)
    const removeFromWishlist = async (courseId) => {
        if (!userId) throw new Error('Please log in first');

        return runAction(courseId, async () => {
            if (!canUpdateCourse(courseId)) return;
            const previousCourse = wishlist.find((item) => item._id === courseId);
            setWishlist((prev) => replaceCourse(prev, courseId, null));

            try {
                await api.delete(`/wishlist/${courseId}`, { timeout: 10000 });
            } catch (err) {
                if (canUpdateCourse(courseId)) {
                    setWishlist((prev) => replaceCourse(prev, courseId, previousCourse));
                    await reconcileCourse(courseId, err);
                }
                throw err;
            }
        });
    };

    // ---> Toggle Wishlist (Heart Button)
    const toggleWishlist = async (course) => {
        if (isInCart(course._id)) return moveToWishlist(course._id);
        return isWishlisted(course._id)
            ? removeFromWishlist(course._id)
            : addToWishlist(course);
    };

    // ---> Move Cart Course to Wishlist (Optimistic)
    const moveToWishlist = async (courseId) => {
        if (!userId) throw new Error('Please log in first');

        return runAction(courseId, async () => {
            if (!canUpdateCourse(courseId)) return;
            const previousCartCourse = cart.find((item) => item._id === courseId);
            const previousWishlistCourse = wishlist.find((item) => item._id === courseId);
            if (!previousCartCourse) return;

            setCart((prev) => replaceCourse(prev, courseId, null));
            setWishlist((prev) => addUniqueCourse(prev, previousCartCourse));

            try {
                const { data } = await api.put(`/cart/${courseId}/move-to-wishlist`, undefined, { timeout: 10000 });
                if (!canUpdateCourse(courseId)) return;
                setWishlist((prev) => replaceCourse(prev, courseId, data.data));
            } catch (err) {
                if (canUpdateCourse(courseId)) {
                    setCart((prev) => replaceCourse(prev, courseId, previousCartCourse));
                    setWishlist((prev) => replaceCourse(prev, courseId, previousWishlistCourse));
                    await reconcileCourse(courseId, err, true);
                }
                throw err;
            }
        });
    };

    // ---> Synchronize Cart and Wishlist After Enrollment

    const removePurchasedCourses = (courseIds) => {

        if (!userId || !mountedRef.current) {
            return;
        }

        if (!Array.isArray(courseIds) || courseIds.length === 0) {
            return;
        }

        const purchasedIds = new Set(
            courseIds.map((id) => String(id))
        );

        purchasedIds.forEach((id) => purchasedRef.current.add(id));

        // Remove purchased courses from cart

        setCart((prev) =>
            prev.filter(
                (course) => !purchasedIds.has(String(course._id))
            )
        );

        // Remove purchased courses from wishlist

        setWishlist((prev) =>
            prev.filter(
                (course) => !purchasedIds.has(String(course._id))
            )
        );
    };


    // ---> Cart Count and Total

    const cartCount = cart.length;

    const wishlistCount = wishlist.length;

    const cartTotal = cart.reduce(
        (total, course) =>
            total + Number(course.price || 0),
        0
    );


    // ---> Retry Failed Initialization

    const refreshShopping = () => {
        if (pendingRef.current.size > 0) return;

        setReloadKey((prev) => prev + 1);
    };


    return (
        <ShoppingContext.Provider
            value={{
                cart,
                wishlist,

                cartCount,
                wishlistCount,
                cartTotal,

                loading,
                initialized,
                error,

                isInCart,
                isWishlisted,
                isPending,

                addToCart,
                removeFromCart,

                addToWishlist,
                removeFromWishlist,
                toggleWishlist,

                moveToWishlist,

                removePurchasedCourses,

                refreshShopping,
            }}
        >
            {children}
        </ShoppingContext.Provider>
    );
};


export const useShopping = () => {

    const context = useContext(ShoppingContext);

    if (!context) {
        throw new Error(
            'useShopping must be used inside ShoppingProvider'
        );
    }

    return context;
};