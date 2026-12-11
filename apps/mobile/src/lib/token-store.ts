import * as SecureStore from 'expo-secure-store';

/**
 * Access token dan refresh token mobile disimpan di expo-secure-store (Keychain di iOS),
 * tidak di AsyncStorage (docs/auth.md, docs/keamanan.md). Salinan di memori menghindari
 * membaca Keychain di setiap request.
 */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const ACCESS_KEY = 'accessToken';
const REFRESH_KEY = 'refreshToken';
// Hanya bisa dibaca saat perangkat tidak terkunci, dan tidak ikut backup ke perangkat lain.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let cache: TokenPair | null | undefined;

export async function loadTokens(): Promise<TokenPair | null> {
  if (cache !== undefined) return cache;
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY, OPTIONS),
    SecureStore.getItemAsync(REFRESH_KEY, OPTIONS),
  ]);
  cache = accessToken && refreshToken ? { accessToken, refreshToken } : null;
  return cache;
}

export async function saveTokens(tokens: TokenPair): Promise<void> {
  cache = tokens;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken, OPTIONS),
    SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken, OPTIONS),
  ]);
}

export async function clearTokens(): Promise<void> {
  cache = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY, OPTIONS),
    SecureStore.deleteItemAsync(REFRESH_KEY, OPTIONS),
  ]);
}

/** Hanya untuk test: lupakan salinan di memori. */
export function resetTokenCache(): void {
  cache = undefined;
}
