import { AuthProvider } from '@/components/auth-provider';
import { RequireAuth } from '@/components/require-auth';

/** Everything under /admin is behind the login. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAuth>{children}</RequireAuth>
    </AuthProvider>
  );
}
