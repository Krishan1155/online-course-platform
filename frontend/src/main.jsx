import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { SkeletonTheme } from 'react-loading-skeleton';

import App from './App';
import { AuthProvider } from './context/AuthContext';

import './index.css';
import './i18n/i18n';

import 'react-loading-skeleton/dist/skeleton.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>

    <GoogleOAuthProvider
      clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}
    >

      <BrowserRouter>

        <AuthProvider>

          <SkeletonTheme
            baseColor="#e5e7eb"
            highlightColor="#f3f4f6"
            duration={1.5}
          >
            <App />
          </SkeletonTheme>

        </AuthProvider>

      </BrowserRouter>

    </GoogleOAuthProvider>

  </React.StrictMode>
);