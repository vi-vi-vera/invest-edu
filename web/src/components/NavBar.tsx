import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../constants/nav';

export default function NavBar() {
  return (
    <nav className="fixed inset-x-0 top-[var(--topbar-height)] z-30 h-[var(--nav-height)] border-b border-line bg-surface-soft/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1200px] items-stretch gap-2 overflow-x-auto px-6 md:px-10">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex cursor-pointer items-center border-b-2 px-4 text-[16px] font-medium transition-colors duration-200 ${
                isActive
                  ? 'border-brand-mid text-brand-mid'
                  : 'border-transparent text-ink-sub hover:border-brand-teal/50 hover:text-brand-mid'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
