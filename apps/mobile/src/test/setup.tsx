import '@/lib/i18n';
import { resetTokenCache } from '@/lib/token-store';
import { router } from './router';
import { sockets } from './socket';

// Router Expo ditiru: test memeriksa ke mana layar berpindah, tanpa navigator sungguhan.
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const { router: mockRouter } = jest.requireActual<typeof import('./router')>('./router');
  return {
    useRouter: () => mockRouter,
    router: mockRouter,
    Redirect: ({ href }: { href: string }) => <Text testID="redirect">{href}</Text>,
  };
});

// SecureStore ditiru dengan Map di memori (isinya bisa diperiksa lewat `secureStore`).
jest.mock('expo-secure-store', () => {
  const { secureStore } = jest.requireActual<typeof import('./secure-store')>('./secure-store');
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key: string) => secureStore.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void secureStore.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void secureStore.delete(key)),
  };
});

// Socket.IO ditiru: test mengendalikan sisi server lewat FakeSocket (test/socket.ts).
jest.mock('socket.io-client', () => ({
  io: jest.requireActual<typeof import('./socket')>('./socket').fakeIo,
}));

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

beforeEach(async () => {
  const { secureStore } = jest.requireActual<typeof import('./secure-store')>('./secure-store');
  secureStore.clear();
  resetTokenCache();
  for (const fn of Object.values(router)) fn.mockReset();
  sockets.length = 0;
});
