import { StrictMode } from 'react';

import { createRoot } from 'react-dom/client';

import './index.css';

import App from './App.tsx';

import {
  AdminPage,
} from './pages/AdminPage';

const isAdminPage =
  window.location.pathname === '/admin' ||
  window.location.pathname === '/admin/';

createRoot(
  document.getElementById('root')!,
).render(
  <StrictMode>
    {isAdminPage ? <AdminPage /> : <App />}
  </StrictMode>,
);
