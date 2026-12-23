import { NavLink } from 'react-router-dom';
import { Compass, Home, MapPin, Tag, User } from 'lucide-react';

export function MobileBottomNav() {
  const items = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/compare', label: 'Compare', icon: Compass },
    { to: '/trips', label: 'Trips', icon: MapPin },
    { to: '/offers', label: 'Offers', icon: Tag },
    { to: '/dashboard', label: 'Profile', icon: User },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95"
      aria-label="Mobile Bottom Navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
                isActive ? 'text-[#2563EB] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
