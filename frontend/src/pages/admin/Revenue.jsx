import { useEffect, useState } from 'react';

import api from '../../api/axios';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatPrice } from '../../utils/helpers';


// ---> Get Purchased Courses

const getPurchasedCourses = (payment) => {

  // New payment architecture

  if (payment.items?.length > 0) {

    return payment.items.map((item) => ({
      title:
        item.title ||
        item.course?.title ||
        'Unavailable course',

      amount: item.amountInPaise / 100,
    }));
  }

  // Support old single-course payments

  return [
    {
      title:
        payment.course?.title ||
        'Unavailable course',

      amount: payment.amount,
    },
  ];
};


// ---> Enrollment Fulfillment Status

const getFulfillmentStatus = (status) => {

  switch (status) {

    case 'completed':
      return {
        label: 'Enrollment completed',
        color: 'bg-green-100 text-green-700',
      };

    case 'pending':
      return {
        label: 'Enrollment pending',
        color: 'bg-yellow-100 text-yellow-700',
      };

    case 'failed':
      return {
        label: 'Enrollment failed',
        color: 'bg-red-100 text-red-700',
      };

    case 'requires_review':
      return {
        label: 'Requires review',
        color: 'bg-orange-100 text-orange-700',
      };

    default:
      return {
        label: 'Enrollment status unknown',
        color: 'bg-gray-100 text-gray-600',
      };
  }
};


// ---> Admin Revenue Component

const AdminRevenue = () => {

  const [stats, setStats] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [reloadKey, setReloadKey] = useState(0);


  // ---> Fetch Revenue Data

  useEffect(() => {

    const controller = new AbortController();

    let active = true;

    const fetchRevenue = async () => {

      setLoading(true);
      setError('');

      try {

        const { data } = await api.get(
          '/payments/admin/revenue',
          {
            signal: controller.signal,
          }
        );

        if (!active) return;

        setStats(data.data);

      } catch (err) {

        if (!active) return;

        setError(
          err.response?.data?.message ||
          'Failed to load revenue data'
        );

      } finally {

        if (active) {
          setLoading(false);
        }
      }
    };

    fetchRevenue();

    return () => {
      active = false;
      controller.abort();
    };

  }, [reloadKey]);


  // ---> Loading State

  if (loading) {

    return (
      <div className="flex justify-center py-16">

        <LoadingSpinner size="lg" />

      </div>
    );
  }


  // ---> Error State

  if (error) {

    return (
      <div className="py-16 text-center">

        <p
          role="alert"
          className="mb-4 text-red-600"
        >
          {error}
        </p>

        <button
          type="button"
          onClick={() =>
            setReloadKey((prev) => prev + 1)
          }
          className="btn-primary"
        >
          Retry
        </button>

      </div>
    );
  }


  return (

    <div>

      {/* Page Heading */}

      <h2 className="mb-6 text-2xl font-bold text-gray-900">
        Revenue Dashboard
      </h2>


      {/* Revenue Summary */}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {/* Total Revenue */}

        <div className="card">

          <p className="text-sm text-gray-500">
            Total Revenue
          </p>

          <p className="text-3xl font-bold text-primary-600">
            {formatPrice(stats?.totalRevenue ?? 0)}
          </p>

        </div>


        {/* Total Transactions */}

        <div className="card">

          <p className="text-sm text-gray-500">
            Transactions
          </p>

          <p className="text-3xl font-bold">
            {stats?.totalTransactions ?? 0}
          </p>

        </div>


        {/* Total Enrollments */}

        <div className="card">

          <p className="text-sm text-gray-500">
            Enrollments
          </p>

          <p className="text-3xl font-bold">
            {stats?.totalEnrollments ?? 0}
          </p>

        </div>


        {/* Total Courses */}

        <div className="card">

          <p className="text-sm text-gray-500">
            Courses
          </p>

          <p className="text-3xl font-bold">
            {stats?.totalCourses ?? 0}
          </p>

        </div>

      </div>


      <div className="grid items-start gap-6 lg:grid-cols-2">


        {/* Monthly Revenue */}

        <div className="card">

          <h3 className="mb-4 font-semibold">
            Monthly Revenue
          </h3>

          {stats?.monthlyRevenue?.length > 0 ? (

            <div className="space-y-2">

              {stats.monthlyRevenue.map((item) => (

                <div
                  key={`${item._id.year}-${item._id.month}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-4 py-3"
                >

                  <span className="text-sm">

                    {new Date(
                      item._id.year,
                      item._id.month - 1,
                      1
                    ).toLocaleDateString(undefined, {
                      month: 'short',
                      year: 'numeric',
                    })}

                  </span>

                  <div className="text-right">

                    <p className="font-medium">
                      {formatPrice(item.revenue)}
                    </p>

                    <p className="text-xs text-gray-500">
                      {item.count} transactions
                    </p>

                  </div>

                </div>

              ))}

            </div>

          ) : (

            <p className="text-gray-500">
              No revenue data yet.
            </p>

          )}

        </div>


        {/* Recent Payments */}

        <div className="card">

          <h3 className="mb-4 font-semibold">
            Recent Payments
          </h3>

          {stats?.recentPayments?.length > 0 ? (

            <div className="space-y-3">

              {stats.recentPayments.map((payment) => {

                const courses =
                  getPurchasedCourses(payment);

                const fulfillment =
                  getFulfillmentStatus(
                    payment.fulfillmentStatus
                  );

                const isCartPurchase =
                  payment.paymentType === 'cart' ||
                  courses.length > 1;

                const paymentDate =
                  payment.paidAt ||
                  payment.createdAt;

                const paymentAmount =
                  payment.amountInPaise != null
                    ? payment.amountInPaise / 100
                    : payment.amount;


                return (

                  <div
                    key={payment._id}
                    className="rounded-lg border border-gray-200 bg-gray-50 p-4"
                  >


                    {/* Student and Amount */}

                    <div className="flex items-start justify-between gap-3">

                      <div className="min-w-0">

                        <p className="truncate font-semibold text-gray-900">

                          {payment.user?.name ||
                            'Unavailable user'}

                        </p>

                        <p className="truncate text-xs text-gray-500">

                          {payment.user?.email || ''}

                        </p>

                      </div>

                      <p className="shrink-0 font-bold text-primary-600">

                        {formatPrice(paymentAmount)}

                      </p>

                    </div>


                    {/* Purchase Type */}

                    <div className="mt-3 flex flex-wrap items-center gap-2">

                      <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-medium text-indigo-700">

                        {isCartPurchase
                          ? 'Cart purchase'
                          : 'Single purchase'}

                      </span>

                      <span className="text-xs text-gray-500">

                        {courses.length}{' '}

                        {courses.length === 1
                          ? 'course'
                          : 'courses'}

                      </span>

                    </div>


                    {/* Purchased Courses */}

                    <div className="mt-3 space-y-1">

                      {courses.map((course, index) => (

                        <div
                          key={index}
                          className="flex items-start justify-between gap-3 text-sm"
                        >

                          <span className="min-w-0 break-words text-gray-700">
                            {course.title}
                          </span>

                          <span className="shrink-0 text-gray-600">
                            {formatPrice(course.amount)}
                          </span>

                        </div>

                      ))}

                    </div>


                    {/* Fulfillment Status and Date */}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3">

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${fulfillment.color}`}
                      >

                        {fulfillment.label}

                      </span>

                      <span className="text-xs text-gray-500">

                        {paymentDate
                          ? new Date(
                              paymentDate
                            ).toLocaleDateString()
                          : 'Date unavailable'}

                      </span>

                    </div>

                  </div>

                );
              })}

            </div>

          ) : (

            <p className="text-gray-500">
              No payments yet.
            </p>

          )}

        </div>

      </div>

    </div>

  );
};

export default AdminRevenue;




//---------------------old code ----------------------------------------


// import { useEffect, useState } from 'react';
// import api from '../../api/axios';
// import LoadingSpinner from '../../components/LoadingSpinner';
// import { formatPrice } from '../../utils/helpers';

// const AdminRevenue = () => {
//   const [stats, setStats] = useState(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     api
//       .get('/payments/admin/revenue')
//       .then(({ data }) => setStats(data.data))
//       .catch(console.error)
//       .finally(() => setLoading(false));
//   }, []);

//   if (loading) {
//     return (
//       <div className="flex justify-center py-16">
//         <LoadingSpinner size="lg" />
//       </div>
//     );
//   }

//   return (
//     <div>
//       <h2 className="mb-6 text-2xl font-bold text-gray-900">Revenue Dashboard</h2>

//       <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
//         <div className="card">
//           <p className="text-sm text-gray-500">Total Revenue</p>
//           <p className="text-3xl font-bold text-primary-600">{formatPrice(stats?.totalRevenue ??  0)}</p>
//         </div>
//         <div className="card">
//           <p className="text-sm text-gray-500">Transactions</p>
//           <p className="text-3xl font-bold">{stats?.totalTransactions || 0}</p>
//         </div>
//         <div className="card">
//           <p className="text-sm text-gray-500">Enrollments</p>
//           <p className="text-3xl font-bold">{stats?.totalEnrollments || 0}</p>
//         </div>
//         <div className="card">
//           <p className="text-sm text-gray-500">Courses</p>
//           <p className="text-3xl font-bold">{stats?.totalCourses || 0}</p>
//         </div>
//       </div>

//       <div className="grid gap-6 lg:grid-cols-2">
//         <div className="card">
//           <h3 className="mb-4 font-semibold">Monthly Revenue</h3>
//           {stats?.monthlyRevenue?.length > 0 ? (
//             <div className="space-y-2">
//               {stats.monthlyRevenue.map((item) => (
//                 <div key={`${item._id.year}-${item._id.month}`} className="flex justify-between rounded-lg bg-gray-50 px-4 py-2">
//                   <span className="text-sm">
//                     {item._id.month}/{item._id.year}
//                   </span>
//                   <span className="font-medium">{formatPrice(item.revenue)} ({item.count} sales)</span>
//                 </div>
//               ))}
//             </div>
//           ) : (
//             <p className="text-gray-500">No revenue data yet.</p>
//           )}
//         </div>

//         <div className="card">
//           <h3 className="mb-4 font-semibold">Recent Payments</h3>
//           {stats?.recentPayments?.length > 0 ? (
//             <div className="space-y-2">
//               {stats.recentPayments.map((payment) => (
//                 <div key={payment._id} className="flex justify-between rounded-lg bg-gray-50 px-4 py-2 text-sm">
//                   <span>{formatPrice(payment.amount)}</span>
//                   <span className="text-gray-500">{new Date(payment.createdAt).toLocaleDateString()}</span>
//                 </div>
//               ))}
//             </div>
//           ) : (
//             <p className="text-gray-500">No payments yet.</p>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default AdminRevenue;
