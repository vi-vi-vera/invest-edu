import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AppLayout from './layout/AppLayout';
import LoginPage from './pages/LoginPage';
import { fetchMe } from './auth/authApi';

const HomePage = lazy(() => import('./pages/HomePage'));
const CoursePage = lazy(() => import('./pages/CoursePage'));
const DataPage = lazy(() => import('./pages/DataPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));

function RequireSession() {
  const [state,setState] = useState<'loading'|'ok'|'no'>('loading')

  useEffect(() => {
    fetchMe().then((res) => {
      if (res) {
        setState('ok')
      } else {
        setState('no')
      }
    });
  }, []);

  if(state === 'loading'){
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-page text-[16px] text-ink-sub">
        正在检查登录状态…
      </div>
    )
  }

  return state === 'ok' ? <Outlet /> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-surface-page text-[16px] text-ink-sub">
            正在加载页面…
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireSession />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/course" element={<CoursePage />} />
              <Route path="/data" element={<DataPage />} />
              <Route path="/review" element={<ReviewPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
