import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { TableSkeleton } from '../../components/Skeletons';
import { formatPrice } from '../../utils/helpers';

const AdminEnrollments = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/enrollments/admin/all')
      .then(({ data }) => setEnrollments(data.data))
      .catch((err) => {
        setError(
          err.response?.data?.message ||
          'Failed to load enrollments.'
        );
      })
      .finally(() => setLoading(false));
  }, []);


  return (
    <div>
      <h2 className="mb-6 text-2xl font-bold text-gray-900">Enrollments</h2>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Student</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Course</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Price</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Enrolled</th>
            </tr>
          </thead>
          <tbody
            aria-busy={loading}
            className="divide-y divide-gray-200"
          >
            {loading ? (

              <TableSkeleton
                rows={8}
                columns={5}
                statusColumn={3}
              />

            ) : enrollments.map((enrollment) => (
              <tr key={enrollment._id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="font-medium">{enrollment.user?.name}</div>
                  <div className="text-sm text-gray-500">{enrollment.user?.email}</div>
                </td>
                <td className="px-4 py-3">{enrollment.course?.title}</td>
                <td className="px-4 py-3">{formatPrice(enrollment.course?.price || 0)}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">
                    {enrollment.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-500">
                  {new Date(enrollment.enrolledAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && !error && enrollments.length === 0 && (
          <div className="py-12 text-center text-gray-500">No enrollments yet.</div>
        )}
      </div>
    </div>
  );
};

export default AdminEnrollments;
