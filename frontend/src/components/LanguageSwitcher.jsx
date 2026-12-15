import { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiGlobe, FiX } from 'react-icons/fi';

import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const languages = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'fr', name: 'Français' },
];

const LanguageSwitcher = ({
  variant = 'icon',
  isOpen,
  onClose,
}) => {
  const { t, i18n } = useTranslation();

  const { user, isAuthenticated, updateUser } = useAuth();

  const dialogRef = useRef(null);
  const savingRef = useRef(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const currentLanguage = (
    i18n.resolvedLanguage ||
    i18n.language ||
    'en'
  ).split('-')[0];

  const currentLanguageName =
    languages.find(
      (lang) => lang.code === currentLanguage
    )?.name || 'English';

  // Open language modal
  const openModal = () => {
    setError('');

    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  };

  // Close language modal
  const closeModal = () => {
    if (savingRef.current) return;

    dialogRef.current?.close();
  };

  // Change language
  const handleLanguageChange = async (languageCode) => {
    if (savingRef.current) return;

    if (!languages.some(
      (lang) => lang.code === languageCode
    )) {
      return;
    }

    // Avoid unnecessary API calls
    if (
      languageCode === currentLanguage &&
      (!isAuthenticated ||
        user?.preferredLanguage === languageCode)
    ) {
      closeModal();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');

    try {
      // Save preference only for authenticated users
      if (
        isAuthenticated &&
        user?.preferredLanguage !== languageCode
      ) {
        const { data } = await api.patch(
          '/auth/profile',
          {
            name: user.name,
            preferredLanguage: languageCode,
          }
        );

        // Update global user information
        updateUser(data.data);
      }

      // Change website language
      await i18n.changeLanguage(languageCode);

      // Persist language in browser
      localStorage.setItem(
        'i18nextLng',
        languageCode
      );

      // Close after successful update
      dialogRef.current?.close();

    } catch (error) {
      console.error(
        'Language change failed:',
        error
      );

      setError(t('nav.languageUpdateFailed'));

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Handle externally controlled modal
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isOpen === true && !dialog.open) {
      setError('');
      dialog.showModal();
    } else if (
      isOpen === false &&
      dialog.open
    ) {
      dialog.close();
    }
  }, [isOpen]);

  // Update HTML language attribute
  useEffect(() => {
    document.documentElement.lang =
      currentLanguage;
  }, [currentLanguage]);

  return (
    <>
      {/* Language trigger */}
      {variant !== 'modal' && (
        <button
          type="button"
          onClick={openModal}
          aria-label={t('nav.chooseLanguage')}
          aria-haspopup="dialog"
          className={
            variant === 'text'
              ? 'flex items-center gap-2 text-sm text-gray-700 hover:text-indigo-600'
              : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-indigo-600 text-gray-800 transition-colors hover:bg-indigo-50'
          }
        >
          {variant === 'text' && (
            <span>{currentLanguageName}</span>
          )}

          <FiGlobe className="h-5 w-5" />
        </button>
      )}

      {/* Language modal */}
      {createPortal(
        <dialog
          ref={dialogRef}
          onClose={() => onClose?.()}
          onCancel={(event) => {
            if (savingRef.current) {
              event.preventDefault();
            }
          }}
          aria-label={t('nav.chooseLanguage')}
          aria-busy={saving}
          onClick={(event) => {
            if (
              event.target === event.currentTarget
            ) {
              closeModal();
            }
          }}
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border-0 bg-white p-0 text-gray-900 shadow-xl backdrop:bg-gray-900/20 backdrop:backdrop-blur-sm"
        >
          <div className="p-6 sm:p-8">

            {/* Modal header */}
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {t('nav.chooseLanguage')}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label={t('nav.close')}
                className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Language options */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {languages.map((language) => (
                <button
                  key={language.code}
                  type="button"
                  lang={language.code}
                  disabled={saving}
                  aria-pressed={
                    currentLanguage === language.code
                  }
                  onClick={() =>
                    handleLanguageChange(
                      language.code
                    )
                  }
                  className={`rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    currentLanguage === language.code
                      ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-600'
                      : 'border-transparent text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {language.name}
                </button>
              ))}
            </div>

            {/* Saving status */}
            {saving && (
              <p
                role="status"
                className="mt-4 text-sm text-gray-500"
              >
                {t('profile.saving')}
              </p>
            )}

          </div>
        </dialog>,
        document.body
      )}
    </>
  );
};

export default LanguageSwitcher;