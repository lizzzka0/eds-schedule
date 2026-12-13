import { useAuth } from '../hooks/useAuth';

import {
  useAccessibility,
} from '../hooks/useAccessibility';

import {
  AccessibilityPanel,
} from '../components/AccessibilityPanel';

import {
  LoginForm,
} from '../components/LoginForm';

import {
  AdminDashboard,
} from '../components/AdminDashboard';

import '../App.css';
import './AdminPage.css';
import { SeminaryBrand } from '../components/SeminaryBrand';
export function AdminPage() {
  const auth = useAuth();

  const accessibility =
    useAccessibility();

  const isAuthenticated =
    auth.state.status === 'authenticated';

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main-content"
      >
        Перейти к основному содержимому
      </a>

      <header className="site-header">
        <div className="site-header__content">
          <div className="site-header__brand">
            <div className="site-header__organization">
              <SeminaryBrand />
            </div>

            <p className="site-header__subtitle">
              Электронное расписание
            </p>
          </div>

          <AccessibilityPanel
            settings={accessibility.settings}
            onToggle={accessibility.toggleAccessibility}
            onFontSizeChange={accessibility.changeFontSize}
            onContrastChange={accessibility.changeContrast}
            onReset={accessibility.resetSettings}
          />
        </div>
      </header>

      <main
        id="main-content"
        className={
          isAuthenticated
            ? 'admin-content admin-content--dashboard'
            : 'admin-content'
        }
        tabIndex={-1}
      >
        {auth.state.status === 'checking' ? (
          <section
            className="auth-card"
            role="status"
          >
            <h1>
              Проверка авторизации
            </h1>

            <p>
              Проверяем наличие действующего сеанса...
            </p>
          </section>
        ) : auth.state.status === 'error' ? (
          <section className="auth-card">
            <h1>
              Не удалось загрузить кабинет
            </h1>

            <p role="alert">
              {auth.state.message}
            </p>

            <button
              type="button"
              onClick={auth.retrySessionCheck}
            >
              Повторить попытку
            </button>

            <a href="/">
              Вернуться к расписанию
            </a>
          </section>
        ) : auth.state.status === 'anonymous' ? (
          <LoginForm
            isSubmitting={auth.action === 'login'}
            error={auth.actionError}
            onSubmit={auth.signIn}
            onClearError={auth.clearActionError}
          />
        ) : (
          <AdminDashboard
            user={auth.state.user}
            isSigningOut={auth.action === 'logout'}
            error={auth.actionError}
            onSignOut={auth.signOut}
          />
        )}
      </main>

      <footer className="site-footer">
        <p>
          Екатеринбургская духовная семинария
        </p>

        <p>
          Сервис электронного расписания
        </p>
      </footer>
    </div>
  );
}
