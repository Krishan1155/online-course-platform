import Skeleton from 'react-loading-skeleton';
import { useTranslation } from 'react-i18next';

export function CourseCardSkeleton() {
  return (
    <article aria-hidden="true" className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4">
      <div className="aspect-video overflow-hidden rounded-lg leading-none">
        <Skeleton height="100%" containerClassName="block h-full" />
      </div>
      <div className="flex flex-1 flex-col pt-4">
        <div className="mb-1 text-xs"><Skeleton width="35%" height={12} /></div>
        <div className="min-h-[2.75rem] leading-snug"><Skeleton count={1.7} height={16} /></div>
        <div className="mt-2 text-xs"><Skeleton width="45%" height={12} /></div>
        <div className="mb-2 mt-4 flex gap-1.5 leading-none">
          <Skeleton width={52} height={26} />
          <Skeleton width={82} height={26} />
        </div>
        <div className="mb-4 mt-2 text-xs"><Skeleton width="65%" height={12} /></div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 leading-none">
          <Skeleton width={65} height={22} />
          <Skeleton width={110} height={42} borderRadius={8} />
        </div>
      </div>
    </article>
  );
}

export function GridSkeleton({ count = 8, component: Card = CourseCardSkeleton, wishlist = false, gap = 'gap-5' }) {
  const { t } = useTranslation();
  return (
    <div role="status">
      <span className="sr-only">
        {wishlist
          ? t('learning.loadingWishlist', { defaultValue: 'Loading wishlist…' })
          : t('learning.loadingCourses', { defaultValue: 'Loading courses…' })}
      </span>
      <div aria-hidden="true" className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${gap}`}>
        {Array.from({ length: count }, (_, index) => <Card key={index} />)}
      </div>
    </div>
  );
}

function EnrolledCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="aspect-video leading-none">
        <Skeleton height="100%" borderRadius={0} containerClassName="block h-full" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1"><Skeleton count={1.65} height={16} /></div>
        <div className="mb-4 text-sm"><Skeleton width="48%" height={13} /></div>
        <div className="mb-3 mt-auto">
          <div className="mb-1 flex justify-between text-xs">
            <Skeleton width={76} height={12} />
            <Skeleton width={30} height={12} />
          </div>
          <div className="h-2 leading-none">
            <Skeleton height={8} borderRadius={99} />
          </div>
        </div>
        <div className="mb-4 text-xs"><Skeleton width="60%" height={12} /></div>
        <div className="leading-none"><Skeleton height={40} borderRadius={8} /></div>
      </div>
    </div>
  );
}

export function MyCoursesSkeleton({ wishlist = false }) {
  return (
    <GridSkeleton
      gap="gap-6"
      wishlist={wishlist}
      component={wishlist ? CourseCardSkeleton : EnrolledCardSkeleton}
    />
  );
}

export function ReviewsSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" className="divide-y divide-gray-100">
      <span className="sr-only">{t('courseDetail.loadingReviews', { defaultValue: 'Loading reviews…' })}</span>
      {[0, 1].map(i => (
        <div key={i} aria-hidden="true" className="flex gap-3 py-5">
          <Skeleton circle width={40} height={40} />
          <div className="min-w-0 flex-1">
            <Skeleton width="36%" height={16} />
            <Skeleton width={90} height={12} />
            <Skeleton count={1.75} height={14} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CourseDetailSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <span className="sr-only">{t('courseDetail.loadingCourse', { defaultValue: 'Loading course…' })}</span>
      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-6 aspect-video w-full overflow-hidden rounded-xl leading-none">
            <Skeleton height="100%" containerClassName="block h-full" />
          </div>
          <div className="mb-2 text-3xl"><Skeleton width="78%" height={30} /></div>
          <div className="mb-4"><Skeleton width="35%" height={16} /></div>
          <div className="mb-6 flex flex-wrap gap-2 leading-none">
            {[92, 112, 96, 78].map(width => (
              <Skeleton key={width} width={width} height={28} borderRadius={99} />
            ))}
          </div>
          <Skeleton width="32%" height={22} />
          <div className="mb-8 mt-3"><Skeleton count={3.6} height={15} /></div>
          <Skeleton width="40%" height={22} />
          <div className="mt-4 space-y-2">
            {[0, 1, 2].map(i => <Skeleton key={i} height={52} borderRadius={8} />)}
          </div>
        </div>
        <div>
          <div className="card sticky top-24">
            <div className="mb-4 text-3xl"><Skeleton width="40%" height={30} /></div>
            <Skeleton height={46} borderRadius={8} />
            <div className="mt-3"><Skeleton height={44} borderRadius={8} /></div>
            <div className="mt-6 space-y-2 border-t border-gray-100 pt-5">
              {['65%', '82%', '56%', '74%'].map(width => (
                <div key={width}><Skeleton width={width} height={15} /></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


export function CartSkeleton({ count = 3 }) {
  const { t } = useTranslation();

  return (
    <div role="status">
      <span className="sr-only">
        {t('shopping.loadingCart', {
          defaultValue: 'Loading cart...',
        })}
      </span>

      <div
        aria-hidden="true"
        className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]"
      >
        {/* Cart Courses */}
        <div className="divide-y divide-gray-200 border-t border-gray-200">

          {Array.from({ length: count }, (_, index) => (
            <div
              key={index}
              className="flex flex-wrap gap-4 py-5 sm:flex-nowrap"
            >
              {/* Thumbnail */}
              <div className="aspect-video w-28 shrink-0 self-start overflow-hidden rounded-md leading-none sm:w-40">
                <Skeleton
                  height="100%"
                  containerClassName="block h-full"
                />
              </div>

              {/* Course Information */}
              <div className="min-w-0 flex-1">
                <Skeleton width="90%" height={17} />

                <div className="mt-1 text-xs">
                  <Skeleton width="48%" height={12} />
                </div>

                <div className="mt-2 text-sm">
                  <Skeleton width="62%" height={14} />
                </div>

                <div className="mt-2 text-xs">
                  <Skeleton width="72%" height={12} />
                </div>

                <div className="mt-3 text-xs">
                  <Skeleton width="55%" height={12} />
                </div>
              </div>

              {/* Price */}
              <Skeleton width={60} height={17} />
            </div>
          ))}

        </div>

        {/* Order Summary */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">

          <div className="mb-2 text-sm">
            <Skeleton width="28%" height={14} />
          </div>

          <div className="mb-5 text-3xl">
            <Skeleton width="55%" height={30} />
          </div>

          <Skeleton height={48} borderRadius={8} />

          <div className="mt-4 text-center text-xs">
            <Skeleton width="62%" height={12} />
          </div>

          <div className="mt-5 border-t border-gray-200 pt-4 text-center">
            <Skeleton width="70%" height={14} />
          </div>

        </div>
      </div>
    </div>
  );
}


export function ProfileSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <span className="sr-only">
        {t('profile.loading', {
          defaultValue: 'Loading profile...',
        })}
      </span>

      <div
        aria-hidden="true"
        className="flex min-h-[600px] flex-col border border-gray-200 bg-white md:flex-row"
      >

        {/* Sidebar */}

        <aside className="w-full shrink-0 border-b border-gray-200 md:w-64 md:border-b-0 md:border-r">

          <div className="flex flex-col items-center px-5 py-6">

            {/* Profile Avatar */}

            <Skeleton circle width={112} height={112} />

            {/* User Name */}

            <div className="mt-4">
              <Skeleton width={140} height={22} />
            </div>

          </div>

          {/* Navigation */}

          <div className="space-y-5 px-5 py-3">
            <Skeleton width="65%" height={18} />
            <Skeleton width="85%" height={18} />
          </div>

        </aside>

        {/* Profile Content */}

        <section className="min-w-0 flex-1">

          {/* Header */}

          <div className="border-b border-gray-200 px-6 py-6 text-center">
            <Skeleton width="35%" height={28} />

            <div className="mt-2">
              <Skeleton width="60%" height={16} />
            </div>
          </div>

          {/* Form */}

          <div className="mx-auto max-w-2xl space-y-6 px-6 py-8">

            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index}>

                <div className="mb-2">
                  <Skeleton width={100} height={16} />
                </div>

                <Skeleton height={46} borderRadius={6} />

              </div>
            ))}

            {/* Save Button */}

            <Skeleton width={100} height={44} borderRadius={8} />

          </div>

        </section>

      </div>
    </div>
  );
}


export function DashboardSkeleton() {
  const { t } = useTranslation();

  return (
    <div role="status">

      <span className="sr-only">
        {t('admin.loadingDashboard', {
          defaultValue: 'Loading dashboard...',
        })}
      </span>

      <div aria-hidden="true" className="space-y-8">

        {/* Dashboard Heading */}

        <header>
          <Skeleton width="35%" height={28} />

          <div className="mt-2">
            <Skeleton width="55%" height={16} />
          </div>
        </header>

        {/* Statistics Cards */}

        <section>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            {Array.from({ length: 4 }).map((_, index) => (

              <div key={index} className="card min-w-0">

                {/* Title */}
                <Skeleton width="55%" height={14} />

                {/* Value */}
                <div className="mt-3">
                  <Skeleton width="65%" height={32} />
                </div>

                {/* Subtitle */}
                <div className="mt-2">
                  <Skeleton width="45%" height={12} />
                </div>

              </div>

            ))}

          </div>
        </section>

        {/* Revenue Chart and Quick Actions */}

        <section className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">

          {/* Revenue Chart */}

          <div className="card min-w-0">

            <div className="mb-6">

              <Skeleton width="40%" height={20} />

              <div className="mt-1">
                <Skeleton width="70%" height={14} />
              </div>

            </div>

            <div className="h-72 w-full leading-none">
              <Skeleton
                height="100%"
                width="100%"
                borderRadius={8}
                containerClassName="block h-full"
              />
            </div>

          </div>

          {/* Quick Actions */}

          <div className="card flex flex-col">

            <Skeleton width="45%" height={20} />

            <div className="mt-1">
              <Skeleton width="75%" height={14} />
            </div>

            <div className="mt-6 flex flex-1 flex-col gap-3">

              {Array.from({ length: 4 }).map((_, index) => (

                <Skeleton
                  key={index}
                  height={44}
                  borderRadius={8}
                />

              ))}

            </div>

          </div>

        </section>

      </div>
    </div>
  );
}

export function TableSkeleton({
  rows = 6,
  columns = 5,
  showThumbnail = false,
  showActions = false,
  statusColumn = -1,
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (

        <tr key={rowIndex} aria-hidden="true">

          {Array.from({ length: columns }).map((_, colIndex) => (

            <td
              key={colIndex}
              className="px-4 py-4"
            >

              {/* Thumbnail and Title */}

              {showThumbnail && colIndex === 0 ? (

                <div className="flex items-center gap-3">

                  <Skeleton
                    width={64}
                    height={48}
                    borderRadius={8}
                  />

                  <div className="flex-1">
                    <Skeleton width="80%" height={16} />
                  </div>

                </div>

              ) : showActions && colIndex === columns - 1 ? (

                /* Action Buttons */

                <div className="flex items-center justify-center gap-2">

                  <Skeleton
                    width={65}
                    height={32}
                    borderRadius={8}
                  />

                  <Skeleton
                    width={38}
                    height={32}
                    borderRadius={8}
                  />

                </div>

              ) : colIndex === statusColumn ? (

                /* Status Badge */

                <div className="text-center">
                  <Skeleton
                    width={85}
                    height={24}
                    borderRadius={50}
                  />
                </div>

              ) : (

                /* Normal Text */

                <Skeleton width="75%" height={16} />

              )}

            </td>

          ))}

        </tr>

      ))}
    </>
  );
}


export function RevenueSkeleton() {
  return (
    <div role="status">

      <span className="sr-only">
        Loading revenue...
      </span>

      <div aria-hidden="true">

        {/* Page Heading */}

        <h2 className="mb-6 text-2xl font-bold text-gray-900">
          Revenue Dashboard
        </h2>

        {/* Revenue Summary */}

        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {Array.from({ length: 4 }).map((_, index) => (

            <div key={index} className="card">

              <Skeleton width="55%" height={14} />

              <div className="mt-1">
                <Skeleton width="70%" height={30} />
              </div>

            </div>

          ))}

        </div>

        <div className="grid items-start gap-6 lg:grid-cols-2">

          {/* Monthly Revenue */}

          <div className="card">

            <h3 className="mb-4 font-semibold">
              Monthly Revenue
            </h3>

            <div className="space-y-2">

              {Array.from({ length: 6 }).map((_, index) => (

                <div
                  key={index}
                  className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
                >

                  <Skeleton width={85} height={16} />

                  <div className="text-right">
                    <Skeleton width={80} height={18} />

                    <div>
                      <Skeleton width={100} height={12} />
                    </div>
                  </div>

                </div>

              ))}

            </div>
          </div>

          {/* Recent Payments */}

          <div className="card">

            <h3 className="mb-4 font-semibold">
              Recent Payments
            </h3>

            <div className="space-y-3">

              {Array.from({ length: 4 }).map((_, index) => (

                <div
                  key={index}
                  className="rounded-lg border border-gray-200 p-4"
                >

                  {/* Student and Amount */}

                  <div className="flex items-center justify-between gap-3">

                    <Skeleton width={110} height={18} />

                    <Skeleton width={70} height={18} />

                  </div>

                  {/* Course Information */}

                  <div className="mt-2">
                    <Skeleton width="75%" height={14} />
                  </div>

                  {/* Payment Date */}

                  <div className="mt-2">
                    <Skeleton width="45%" height={12} />
                  </div>

                  {/* Enrollment Status */}

                  <div className="mt-3">
                    <Skeleton
                      width={145}
                      height={24}
                      borderRadius={50}
                    />
                  </div>

                </div>

              ))}

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}