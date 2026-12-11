import { messages } from '@app-todo/shared';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { type AuthFlow, AuthFlowProvider } from '@/lib/auth-flow';

export { router } from './router';

export function renderScreen(ui: ReactElement, flow: AuthFlow = {}) {
  const user = userEvent.setup();
  const result = render(
    <NextIntlClientProvider locale="id" messages={messages.id}>
      <AuthFlowProvider initial={flow}>{ui}</AuthFlowProvider>
    </NextIntlClientProvider>,
  );
  return { user, ...result };
}
