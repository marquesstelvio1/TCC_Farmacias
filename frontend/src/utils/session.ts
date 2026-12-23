export type SessionScope = 'admin' | 'farmacia' | 'estafeta';

const TOKEN_KEY = (scope: SessionScope) => `${scope}_token`;
const USER_KEY = (scope: SessionScope) => `${scope}_usuario`;

export function tokenExpirado(jwtToken: string | null): boolean {
  if (!jwtToken) return true;
  try {
    const partes = jwtToken.split('.');
    if (partes.length !== 3) return true;
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function salvarSessao(scope: SessionScope, token: string, usuario: unknown): void {
  const serializedUser = JSON.stringify(usuario);
  sessionStorage.setItem(TOKEN_KEY(scope), token);
  sessionStorage.setItem(USER_KEY(scope), serializedUser);
  localStorage.setItem(TOKEN_KEY(scope), token);
  localStorage.setItem(USER_KEY(scope), serializedUser);
}

export function limparSessao(scope: SessionScope): void {
  sessionStorage.removeItem(TOKEN_KEY(scope));
  sessionStorage.removeItem(USER_KEY(scope));
  localStorage.removeItem(TOKEN_KEY(scope));
  localStorage.removeItem(USER_KEY(scope));
}

export function obterTokenSessao(scope: SessionScope): string | null {
  return sessionStorage.getItem(TOKEN_KEY(scope)) || localStorage.getItem(TOKEN_KEY(scope));
}

export function obterSessaoValida<T extends { tipo?: string }>(
  scope: SessionScope,
  rolesPermitidos: string[]
): { token: string; usuario: T } | null {
  const token = sessionStorage.getItem(TOKEN_KEY(scope)) || localStorage.getItem(TOKEN_KEY(scope));
  const rawUser = sessionStorage.getItem(USER_KEY(scope)) || localStorage.getItem(USER_KEY(scope));

  if (!token || !rawUser || tokenExpirado(token)) {
    return null;
  }

  try {
    const usuario = JSON.parse(rawUser) as T;
    if (!usuario || typeof usuario !== 'object' || !usuario.tipo || !rolesPermitidos.includes(usuario.tipo)) {
      return null;
    }
    return { token, usuario };
  } catch {
    return null;
  }
}
