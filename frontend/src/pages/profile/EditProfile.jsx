import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const EditProfile = () => {
  const { user, updateUser } = useAuth();
  const { t, i18n } = useTranslation();

  const [name, setName] = useState(user?.name || '');

  const [language, setLanguage] = useState(
    user?.preferredLanguage || 'en'
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);


  useEffect(() => {
    setName(user?.name || '');
    setLanguage(user?.preferredLanguage || 'en');
  }, [user?.name, user?.preferredLanguage]);

  // Automatically hide success message
useEffect(() => {
  if (!success) return;

  const timer = setTimeout(() => {
    setSuccess(false);
  }, 3000);

  return () => clearTimeout(timer);
}, [success]);

// Automatically hide error message
useEffect(() => {
  if (!error) return;

  const timer = setTimeout(() => {
    setError('');
  }, 3000);

  return () => clearTimeout(timer);
}, [error]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError('');
    setSuccess(false);

    if (!name.trim()) {
      setError(t('profile.nameRequired'));
      return;
    }

    setSaving(true);

    try {
      const { data } = await api.patch('/auth/profile', {
        name: name.trim(),
        preferredLanguage: language,
      });

      // Update navbar and sidebar user information
      updateUser(data.data);

      // Change website language
      await i18n.changeLanguage(
        data.data.preferredLanguage
      );

      setSuccess(true);
    } catch (error) {
      setError(
        error.response?.data?.message ||
        t('profile.updateFailed')
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-md border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-colors focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600';

  return (
    <>
      {/* Page header */}
      <div className="border-b border-gray-200 px-6 py-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          {t('profile.EditProfile')}
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          {t('profile.profileDescription')}
        </p>
      </div>

      {/* Profile form */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl space-y-6 px-6 py-8"
      >
        {error && (
          <div role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-700">
            {t('profile.updateSuccess')}
          </div>
        )}

        {/* Full name */}
        <div>
          <label
            htmlFor="fullName"
            className="mb-2 block text-sm font-semibold text-gray-900"
          >
            {t('profile.fullName')}
          </label>

          <input
            id="fullName"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            autoComplete="name"
            maxLength={100}
            required
          />
        </div>

        {/* Language selection */}
        <div>
          <label
            htmlFor="language"
            className="mb-2 block text-sm font-semibold text-gray-900"
          >
            {t('nav.language')}
          </label>

          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className={inputClass}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="fr">Français</option>
          </select>
        </div>

        {/* Save button */}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? t('profile.saving')
            : t('profile.save')}
        </button>
      </form>
    </>
  );
};

export default EditProfile;