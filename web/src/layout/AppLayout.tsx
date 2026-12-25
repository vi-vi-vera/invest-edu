import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from '../components/TopBar';
import NavBar from '../components/NavBar';
import DisclaimerBar from '../components/DisclaimerBar';
import FloatingAssistant from '../components/FloatingAssistant';

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-bg-page-gradient">
      <TopBar />
      <NavBar />
      <main className="mx-auto w-full max-w-[1200px] px-6 pb-[calc(var(--disclaimer-height)+48px)] pt-[calc(var(--topbar-height)+var(--nav-height)+32px)] md:px-10">
        <Suspense
          fallback={
            <div className="flex min-h-[240px] items-center justify-center text-[16px] text-ink-sub">
              正在加载页面…
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <DisclaimerBar />
      <FloatingAssistant />
    </div>
  );
}
