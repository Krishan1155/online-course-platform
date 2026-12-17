
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { TableSkeleton } from '../../components/Skeletons';
import ConfirmModal from '../../components/ConfirmModal';
import { formatPrice, getImageUrl } from '../../utils/helpers';

import { FaTrashAlt, FaEdit } from 'react-icons/fa';

const AdminCourses = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Error message
  const [error, setError] = useState('');

  // Fetch all courses
  const fetchCourses = async () => {
    try {
      const { data } = await api.get('/courses/admin/all');
      setCourses(data.data);
    } catch (error) {
      setError(
        error.response?.data?.message || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // Delete course
  const handleDelete = async () => {
    if (!confirmDelete || deleting) return;

    try {
      setDeleting(true);
      setError('');

      await api.delete(`/courses/${confirmDelete.id}`);

      setCourses((prev) =>
        prev.filter((course) => course._id !== confirmDelete.id)
      );

      setConfirmDelete(null);
    } catch (error) {
      setError(
        error.response?.data?.message || error.message
      );
    } finally {
      setDeleting(false);
    }
  };


  return (
    <div className="min-w-0">

      {/* Page heading */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">
            Manage Courses
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Manage courses, pricing, and publication status.
          </p>
        </div>

        <Link
          to="/admin/courses/create"
          className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          <span className="text-lg leading-none">+</span>
          Create Course
        </Link>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError('')}
              className="font-semibold hover:text-red-900"
              aria-label="Close error"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Courses table */}
      <div className="w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="w-full overflow-x-auto">
          <table className="w-full table-auto divide-y divide-gray-200">

            <colgroup>
              <col className="w-[43%]" />
              <col className="w-[17%]" />
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[15%]" />
            </colgroup>

            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Course
                </th>

                <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Category
                </th>

                <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Price
                </th>

                <th className="px-4 py-4 text-center text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Status
                </th>

                <th className="w-[170px] px-2 py-4 text-center text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody
              aria-busy={loading}
              className="divide-y divide-gray-100"
            >
              {loading ? (

                <TableSkeleton
                  rows={6}
                  columns={5}
                  showThumbnail
                  showActions
                  statusColumn={3}
                />

              ) : courses.map((course) => (
                <tr
                  key={course._id}
                  className="transition-colors duration-200 hover:bg-indigo-50/40"
                >

                  {/* Course */}
                  <td className="px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getImageUrl(course.thumbnail)}
                        alt=""
                        className="h-12 w-16 shrink-0 rounded-lg border border-gray-100 bg-gray-50 object-cover"
                      />

                      <span className="min-w-0 break-words text-sm font-semibold leading-5 text-gray-900">
                        {course.title}
                      </span>
                    </div>
                  </td>

                  {/* Category */}
                  <td className="px-4 py-4 text-sm leading-5 text-gray-600">
                    <span className="break-words">
                      {course.category}
                    </span>
                  </td>

                  {/* Price */}
                  <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-gray-800">
                    {course.price === 0
                      ? 'Free'
                      : formatPrice(course.price)}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-4 text-center">
                    <span
                      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${course.isPublished
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-amber-50 text-amber-700 ring-amber-200'
                        }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${course.isPublished
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                          }`}
                      />

                      {course.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="w-[170px] whitespace-nowrap px-2 py-4">
                    <div className="flex items-center justify-center gap-1.5">

                      {/* Edit */}
                      <Link
                        to={`/admin/courses/edit/${course._id}`}
                        aria-label={`Edit ${course.title}`}
                        title="Edit course"
                        className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-100"
                      >
                        <FaEdit size={14} aria-hidden="true" />
                        Edit
                      </Link>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setConfirmDelete({
                            id: course._id,
                            title: course.title,
                          });
                        }}
                        disabled={deleting}
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={`Delete ${course.title}`}
                        title="Delete course"
                      >
                        <FaTrashAlt size={14} />
                      </button>

                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Empty state */}
        {!loading && !error && courses.length === 0 && (
          <div className="px-6 py-14 text-center">
            <h3 className="font-semibold text-gray-900">
              No courses yet
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Create your first course to get started.
            </p>
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      <ConfirmModal
        isOpen={!!confirmDelete}
        title="Delete Course?"
        message={`Are you sure you want to delete "${confirmDelete?.title}"? This action cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleting) {
            setConfirmDelete(null);
          }
        }}
        loading={deleting}
      />

    </div>
  );
};

export default AdminCourses;
