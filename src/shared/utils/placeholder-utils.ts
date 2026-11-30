import crypto from 'crypto';

const EMAIL_PLACEHOLDER_PREFIX = 'sem-email-';
const EMAIL_PLACEHOLDER_DOMAIN = '@placeholder.oleocircular.local';
const DOCUMENTO_PLACEHOLDER_PREFIX = 'SEM-DOC-';
export const PLACEHOLDER_SENHA_HASH = '!SEM_ACESSO!';

function randomToken(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

export function gerarPlaceholderEmail(): string {
  return `${EMAIL_PLACEHOLDER_PREFIX}${randomToken()}${EMAIL_PLACEHOLDER_DOMAIN}`;
}

export function gerarPlaceholderDocumento(): string {
  return `${DOCUMENTO_PLACEHOLDER_PREFIX}${randomToken()}`;
}

export function isPlaceholderEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalizado = email.trim().toLowerCase();
  return (
    normalizado.startsWith(EMAIL_PLACEHOLDER_PREFIX) &&
    normalizado.endsWith(EMAIL_PLACEHOLDER_DOMAIN)
  );
}

export function isPlaceholderDocumento(documento?: string | null): boolean {
  if (!documento) return false;
  return documento.trim().startsWith(DOCUMENTO_PLACEHOLDER_PREFIX);
}

export function isPlaceholderSenhaHash(senhaHash?: string | null): boolean {
  if (!senhaHash) return false;
  return senhaHash === PLACEHOLDER_SENHA_HASH;
}

