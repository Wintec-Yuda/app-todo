import { render, userEvent } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { type AuthFlow, AuthFlowProvider, useAuthFlow } from '@/lib/auth-flow';
import { TasksToast } from '@/components/task-parts';
import { i18n } from '@/lib/i18n';
import { TasksProvider } from '@/lib/tasks-store';

export { router } from './router';
export { secureStore } from './secure-store';
export { lastSocket, sockets } from './socket';

/** Isi flow terakhir, supaya test bisa memeriksa data yang dibawa ke layar berikutnya. */
export const flowSpy: { current: AuthFlow } = { current: {} };

function FlowSpy({ children }: { children: ReactNode }) {
  flowSpy.current = useAuthFlow().flow;
  return children;
}

export async function renderScreen(ui: ReactElement, flow: AuthFlow = {}) {
  const user = userEvent.setup();
  const result = await render(
    <I18nextProvider i18n={i18n}>
      <AuthFlowProvider initial={flow}>
        <FlowSpy>{ui}</FlowSpy>
      </AuthFlowProvider>
    </I18nextProvider>,
  );
  return { user, ...result };
}

/** Layar tugas di dalam TasksProvider dan pesan singkatnya, seperti di app/tasks/_layout.tsx. */
export async function renderTasks(ui: ReactElement) {
  const user = userEvent.setup();
  const result = await render(
    <I18nextProvider i18n={i18n}>
      <TasksProvider>
        {ui}
        <TasksToast />
      </TasksProvider>
    </I18nextProvider>,
  );
  return { user, ...result };
}
