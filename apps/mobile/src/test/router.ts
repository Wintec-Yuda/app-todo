/** Router tiruan untuk test (dipasang di setup.tsx). */
export const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  navigate: jest.fn(),
};
