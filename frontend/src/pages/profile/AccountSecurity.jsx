import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GoogleLogin } from '@react-oauth/google';
import { FiLock, FiEye, FiEyeOff } from 'react-icons/fi';

import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const AccountSecurity = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const hasPassword = user?.hasPassword !== false;

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [visible, setVisible] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [googleNonce, setGoogleNonce] = useState('');

  useEffect(() => {
  if (!error) return;

  const timer = setTimeout(() => {
    setError('');
  }, 3000);

  return () => clearTimeout(timer);
}, [error]);

  const fields = [
    ...(hasPassword
      ? [
          {
            name: 'currentPassword',
            label: t('profile.currentPassword'),
            autoComplete: 'current-password',
          },
        ]
      : []),

    {
      name: 'newPassword',
      label: t('profile.newPassword'),
      autoComplete: 'new-password',
    },

    {
      name: 'confirmPassword',
      label: t('profile.confirmPassword'),
      autoComplete: 'new-password',
    },
  ];

  // Validate password fields
  const validatePasswords = () => {
    if (
      hasPassword &&
      !passwords.currentPassword
    ) {
      setError(t('profile.currentPasswordRequired'));
      return false;
    }

    if (
      passwords.newPassword.length < 8 ||
      new TextEncoder().encode(
        passwords.newPassword
      ).length > 72
    ) {
      setError(t('profile.passwordLength'));
      return false;
    }

    if (
      passwords.newPassword !==
      passwords.confirmPassword
    ) {
      setError(t('profile.passwordMismatch'));
      return false;
    }

    return true;
  };

  // Common password update function
  const savePassword = async (payload) => {
    await api.patch('/auth/change-password', payload);

    // Clear sensitive form data
    setPasswords({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });

    setGoogleNonce('');

    // Clear authentication
    localStorage.removeItem('token');

    window.dispatchEvent(
      new Event('auth:logout')
    );

    navigate('/login', {
      replace: true,
      state: {
        message: t('profile.passwordUpdateSuccess'),
      },
    });
  };

  // Submit password form
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving || googleNonce) return;

    setError('');

    if (!validatePasswords()) return;

    setSaving(true);

    try {
      // Normal password change
      if (hasPassword) {
        await savePassword({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        });
      }

      // Google user setting first password
      else {
        const { data } = await api.patch(
          '/auth/change-password',
          {
            requestChallenge: true,
          }
        );

        setGoogleNonce(data.data.nonce);
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
        t('profile.passwordUpdateFailed')
      );
    } finally {
      setSaving(false);
    }
  };

  // Google verification for first password
  const handleGoogleSuccess = async (
    credentialResponse
  ) => {
    if (saving || !googleNonce) return;

    setError('');

    if (!validatePasswords()) {
      setGoogleNonce('');
      return;
    }

    if (!credentialResponse.credential) {
      setError(t('profile.googleVerificationFailed'));
      setGoogleNonce('');
      return;
    }

    setSaving(true);

    try {
      await savePassword({
        newPassword: passwords.newPassword,
        googleCredential:
          credentialResponse.credential,
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
        t('profile.passwordUpdateFailed')
      );

      setGoogleNonce('');
    } finally {
      setSaving(false);
    }
  };

  const handleGoogleError = () => {
    setError(t('profile.googleVerificationFailed'));
    setGoogleNonce('');
  };

  return (
    <>
      {/* Page header */}
      <div className="border-b border-gray-200 px-6 py-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900">
          {t('profile.accountSecurity')}
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          {t('profile.accountDescription')}
        </p>
      </div>

      {/* Read-only email */}
      <div className="border-b border-gray-200">
        <div className="mx-auto max-w-2xl px-6 py-7">
          <label
            htmlFor="accountEmail"
            className="mb-2 block text-sm font-semibold text-gray-900"
          >
            {t('profile.email')}
          </label>

          <div className="relative">
            <input
              id="accountEmail"
              type="email"
              value={user?.email || ''}
              readOnly
              className="w-full rounded-md border border-gray-300 bg-gray-50 px-4 py-3 pr-12 text-sm text-gray-600"
            />

            <FiLock className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          </div>

          <p className="mt-2 text-xs text-gray-500">
            {t('profile.emailReadOnly')}
          </p>
        </div>
      </div>

      {/* Password form */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl space-y-5 px-6 py-8"
      >
        {/* First-time Google user notice */}
        {!hasPassword && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-700">
            {t('profile.firstPasswordNotice')}
          </div>
        )}

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="rounded-md bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Password fields */}
        {fields.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={field.name}
              className="mb-2 block text-sm font-semibold text-gray-900"
            >
              {field.label}
            </label>

            <div className="relative">
              <input
                id={field.name}
                type={
                  visible[field.name]
                    ? 'text'
                    : 'password'
                }
                value={passwords[field.name]}
                onChange={(e) =>
                  setPasswords((prev) => ({
                    ...prev,
                    [field.name]: e.target.value,
                  }))
                }
                autoComplete={field.autoComplete}
                disabled={saving || !!googleNonce}
                required
                className="w-full rounded-md border border-gray-300 px-4 py-3 pr-12 text-sm outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 disabled:bg-gray-50"
              />

              <button
                type="button"
                aria-label={
                  visible[field.name]
                    ? t('profile.hidePassword')
                    : t('profile.showPassword')
                }
                onClick={() =>
                  setVisible((prev) => ({
                    ...prev,
                    [field.name]: !prev[field.name],
                  }))
                }
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-indigo-600"
              >
                {visible[field.name]
                  ? <FiEyeOff />
                  : <FiEye />}
              </button>
            </div>
          </div>
        ))}

        <p className="text-xs text-gray-500">
          {t('profile.passwordNotice')}
        </p>

        {/* Submit button */}
        {!googleNonce && (
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? t('profile.saving')
              : hasPassword
                ? t('profile.changePassword')
                : t('profile.setPassword')}
          </button>
        )}

        {/* Google identity verification */}
        {!hasPassword && googleNonce && (
          <div className="space-y-4 rounded-lg border border-gray-200 p-4">
            <p className="text-sm font-medium text-gray-700">
              {t('profile.verifyGoogleAccount')}
            </p>

            {!saving ? (
              <GoogleLogin
                key={googleNonce}
                nonce={googleNonce}
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                useOneTap={false}
                text="continue_with"
              />
            ) : (
              <p role="status" className="text-sm text-gray-500">
                {t('profile.saving')}
              </p>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => setGoogleNonce('')}
              className="text-sm text-gray-600 hover:text-indigo-600"
            >
              {t('nav.close')}
            </button>
          </div>
        )}

        {/* Alternative email verification */}
        {!hasPassword && (
          <div>
            <Link
              to="/forgot-password"
              className="text-sm text-indigo-600 hover:underline"
            >
              {t('profile.setPasswordByEmail')}
            </Link>
          </div>
        )}
      </form>
    </>
  );
};

export default AccountSecurity;