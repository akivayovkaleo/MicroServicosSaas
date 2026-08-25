import type { Metadata } from 'next';

import { AuthProvider } from '@/components/auth-provider';
import { SignupForm } from './signup-form';

export const metadata: Metadata = {
  title: 'Criar conta',
  description: 'Crie sua conta e comece a receber agendamentos online.',
};

export default function SignupPage() {
  return (
    <AuthProvider>
      <SignupForm />
    </AuthProvider>
  );
}
