import { AdminGuard } from '@/components/admin/AdminGuard';
import { AdminWorkspace } from '@/components/admin/AdminWorkspace';
import './admin.css';

export const metadata = {
  title: 'Boshqaruv markazi',
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="admin-workspace">
      <AdminGuard>
        <AdminWorkspace>{children}</AdminWorkspace>
      </AdminGuard>
    </div>
  );
}
