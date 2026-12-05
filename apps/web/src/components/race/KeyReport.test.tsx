import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import { resetCommandLineForTests } from '../../commands/commandLineStore';
import { newRecording } from '../../lib/typingAnalysis';
import { command, WithCommands } from '../../test/commands';
import { renderWithProviders } from '../../test/utils';
import { KeyReport } from './KeyReport';

afterEach(() => resetCommandLineForTests());

it('switches the typing report from the command line', async () => {
  renderWithProviders(
    <MemoryRouter>
      <WithCommands>
        <KeyReport text="ab cd" recording={newRecording()} />
      </WithCommands>
    </MemoryRouter>,
  );
  expect(screen.getByRole('tab', { name: 'Keys' })).toHaveAttribute('aria-selected', 'true');
  await command('report fingers');
  expect(screen.getByRole('tab', { name: 'Fingers' })).toHaveAttribute('aria-selected', 'true');
  await command('report keys');
  expect(screen.getByRole('tab', { name: 'Keys' })).toHaveAttribute('aria-selected', 'true');
});
