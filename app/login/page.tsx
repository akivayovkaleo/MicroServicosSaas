import type { Metadata } from 'next';

import { AuthProvider } from '@/components/auth-provider';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Entrar',
  description: 'Acesse o painel do seu estabelecimento.',
};

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginForm />
    </AuthProvider>
  );
}
