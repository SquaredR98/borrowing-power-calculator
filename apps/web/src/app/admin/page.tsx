import type { Metadata } from 'next';

import { AdminWorkspace } from '@/components/admin/AdminWorkspace';

export const metadata: Metadata = { title: 'Lender rules · Borrowing Power Calculator' };

export default function AdminPage() {
  return <AdminWorkspace />;
}
