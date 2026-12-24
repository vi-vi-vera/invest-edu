import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { APP_NAME, GLOBAL_DISCLAIMER } from '../constants/nav';
import { setCachedUser, type UserInfo } from '../auth/session';

export default function LoginPage() {
  const navigate = useNavigate();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError('');
    setPending(true);

    const response = await fetch('/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ username:account.trim(), password }),
    });

    setPending(false);

    if(!response.ok){
      const data = (await response.json()) as { detail?: string };
      setError(data.detail ?? '账号或密码错误');
      return;
    }

    const user = (await response.json()) as UserInfo;
    setCachedUser(user);
    navigate('/', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-page-gradient">
      <header className="h-[var(--topbar-height)] bg-topbar-gradient">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-6 md:px-10">
          <span className="text-[18px] font-semibold tracking-wide text-white">{APP_NAME}</span>
          <span className="hidden text-[13px] text-white/85 sm:inline">数据更新：每日采集后更新</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px] animate-fade-up rounded-panel border border-white/70 bg-white/80 p-8 shadow-panel backdrop-blur-xl md:p-10">
          <h1 className="section-title text-center">登录</h1>
          <p className="body-text mt-3 text-center">使用内置账号进入学习空间，进度与留痕按账号分别保存。</p>

          <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-2 text-[16px] font-medium text-ink-main">
              账号
              <input
                type="text"
                value={account}
                onChange={(event) => setAccount(event.target.value)}
                placeholder="内置账号"
                autoComplete="username"
                className="field-input"
              />
            </label>
            <label className="flex flex-col gap-2 text-[16px] font-medium text-ink-main">
              密码
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="密码"
                autoComplete="current-password"
                className="field-input"
              />
            </label>
            <button type="submit" disabled={pending} className="primary-button mt-2 w-full cursor-pointer">
              {pending ? '登录中...' : '登录'}
            </button>
          </form>

          {error && <p className="mt-3 text-[13px] text-ink-error">{error}</p>}
          <p className="mt-5 text-[13px] leading-6 text-ink-sub">
            校验失败时使用固定提示文案，不提示账号是否存在。
          </p>
          <p className="mt-3 text-[13px] text-ink-sub">无注册入口 · 不收集个人信息</p>
        </div>
      </main>

      <footer className="border-t border-line bg-white/90 px-6 py-4 text-center text-[13px] text-ink-sub">
        {GLOBAL_DISCLAIMER}
      </footer>
    </div>
  );
}
