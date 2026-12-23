import { useEffect, useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { Car, WifiOff } from 'lucide-react';
import { MobileBottomNav } from '../components/MobileBottomNav';
import { Navbar } from '../components/Navbar';
import { SosModal } from '../components/SosModal';
import { SupportChatbot } from '../components/SupportChatbot';
import { ToastContainer } from '../components/ToastContainer';

export function MainLayout() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0F172A] dark:text-slate-100">
      <Navbar />
      {offline && (
        <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">
          <WifiOff className="h-3.5 w-3.5" /> Offline Mode: Cached locations &amp; FAQs remain accessible.
        </div>
      )}
      <ToastContainer />
      <SosModal />
      <main className="flex-1 pb-20 md:pb-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-10 pb-24 md:pb-10 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                <Car className="h-4 w-4" />
              </div>
              <span className="font-display text-lg font-extrabold">RideSync</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              One Search. Every Ride. Best Price. Compare Uber, Ola, Rapido, and Namma Yatri side by side.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><Link to="/" className="hover:text-[#2563EB]">Home Search</Link></li>
              <li><Link to="/compare" className="hover:text-[#2563EB]">Compare Fares</Link></li>
              <li><Link to="/offers" className="hover:text-[#2563EB]">Offers &amp; Coupons</Link></li>
              <li><Link to="/trips" className="hover:text-[#2563EB]">My Trips</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Portals
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><Link to="/dashboard" className="hover:text-[#2563EB]">Passenger Dashboard</Link></li>
              <li><Link to="/driver" className="hover:text-[#2563EB]">Demo Driver Portal</Link></li>
              <li><Link to="/admin" className="hover:text-[#2563EB]">Admin Analytics</Link></li>
              <li><Link to="/support" className="hover:text-[#2563EB]">Help &amp; Support</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Transparency &amp; Safety
            </h4>
            <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Demo Mode uses simulated fares, vehicles, and drivers. External bookings link out via
              authorized provider URLs when Live credentials are not configured.
            </p>
          </div>
        </div>
      </footer>

      <SupportChatbot />
      <MobileBottomNav />
    </div>
  );
}
