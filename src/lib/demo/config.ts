/**
 * Modo demonstração.
 *
 * Liga sozinho quando o Firebase não está configurado, para que o protótipo
 * rode ponta a ponta — cadastro, agenda, checkout, Vila — sem banco de dados,
 * sem chave de API e sem custo. Os dados ficam no localStorage do navegador.
 *
 * Com o Firebase configurado, o app usa o backend real. Para forçar a demo
 * mesmo assim, defina NEXT_PUBLIC_DEMO_MODE=true.
 */

export function isDemoMode(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return true;
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return false;

  // Sem projeto Firebase, a demo é a única forma de o app funcionar.
  return !process.env.NEXT_PUBLIC_FIREBASE_API_KEY || !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
}

/** Prefixo de todas as chaves gravadas no navegador. */
export const DEMO_NAMESPACE = 'agenda-demo:v1';
