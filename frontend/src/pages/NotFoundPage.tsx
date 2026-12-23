import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] dark:bg-blue-950">
        <Compass className="h-8 w-8" />
      </div>
      <h1 className="mt-5 font-display text-4xl font-extrabold">404 — Route Not Found</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Looks like this destination isn’t on our map. Let’s take you back to RideSync home.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white"
      >
        Back to Home
      </Link>
    </div>
  );
}
