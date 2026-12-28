import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { APP_NAME } from '../constants/nav';
import { logout } from '../auth/authApi';
import { getCachedUser } from '../userInfoCache';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/request';


export default function TopBar() {
  const navigate = useNavigate();

  const user = getCachedUser();
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ updated_at: string | null }>('/data/quotes', { skipAuthRedirect: true })
      .then((data) => {
        if (active) setUpdatedAt(data.updated_at);
      })
      .catch(() => {
        if (active) setUpdatedAt(null);
      });
    return () => {
      active = false;
    };
  }, []);


  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 h-[var(--topbar-height)] bg-topbar-gradient shadow-sm">
      <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-6 md:px-10">
        <span className="text-[18px] font-semibold tracking-wide text-white">{APP_NAME}</span>
        <div className="flex items-center gap-5">
          {user && <span className="hidden text-[13px] text-white/85 sm:inline">{user.username}</span>}
          <span className="hidden text-[13px] text-white/85 sm:inline">数据更新：{updatedAt ?? '暂无采集运行记录'}</span>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-[13px] text-white transition-all duration-200 hover:bg-white/20 active:scale-[0.97]"
          >
            <LogOut size={14} aria-hidden />
            退出登录
          </button>
        </div>
      </div>
    </header>
  );
}
