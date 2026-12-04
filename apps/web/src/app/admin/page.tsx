import type { Metadata } from 'next';
import { AdminDashboardScreen } from '@/components/admin/admin-dashboard-screen';

export const metadata: Metadata = {
  title: 'نمای کلی مدیریت',
  robots: { index: false, follow: false },
};

export default function AdminDashboardPage() {
  return <AdminDashboardScreen />;
}
