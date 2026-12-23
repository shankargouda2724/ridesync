import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { BookingReviewPage } from './pages/BookingReviewPage';
import { ComparePage } from './pages/ComparePage';
import { DriverDashboardPage } from './pages/DriverDashboardPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OffersPage } from './pages/OffersPage';
import { PassengerDashboardPage } from './pages/PassengerDashboardPage';
import { SharedTripPage } from './pages/SharedTripPage';
import { SupportPage } from './pages/SupportPage';
import { TrackingPage } from './pages/TrackingPage';
import { TripsPage } from './pages/TripsPage';
import { useAuthStore } from './store/useAuthStore';

export function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/book" element={<BookingReviewPage />} />
          <Route path="/track/:id" element={<TrackingPage />} />
          <Route path="/shared/:shareToken" element={<SharedTripPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/dashboard" element={<PassengerDashboardPage />} />
          <Route path="/driver" element={<DriverDashboardPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
