/**
 * Firebase Auth error codes translated into something a shop owner can act on.
 * Anything unmapped falls back to a plain sentence rather than a raw code.
 */

const MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'E-mail inválido.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Já existe uma conta com este e-mail.',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/missing-password': 'Digite sua senha.',
  'auth/too-many-requests':
    'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
  'auth/network-request-failed': 'Sem conexão. Verifique sua internet e tente novamente.',
  'auth/operation-not-allowed':
    'Login por e-mail e senha não está habilitado no projeto Firebase. Ative em Authentication → Sign-in method.',
  'auth/api-key-not-valid': 'Chave do Firebase inválida. Confira as variáveis NEXT_PUBLIC_FIREBASE_*.',
};

export function authErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code && MESSAGES[code]) return MESSAGES[code];
  if (code.startsWith('auth/')) {
    return 'Não foi possível concluir. Confira os dados e tente novamente.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Algo deu errado. Tente novamente.';
}
