import { act, fireEvent, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { closeCommandLine, isCommandLineOpen, openCommandLine } from '../commands/commandLineStore';
import { CommandsProvider } from '../commands/CommandsContext';
import { CommandLine } from '../components/command/CommandLine';

/** A page with the command line around it, as `AppShell` gives it (no global commands). */
export function WithCommands({ children }: { children: ReactNode }) {
  return (
    <CommandsProvider>
      {children}
      <CommandLine />
    </CommandsProvider>
  );
}

async function enter(text: string) {
  const input = screen.getByRole('combobox', { name: /^Command$|Type y to confirm/ });
  fireEvent.change(input, { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(input, { key: 'Enter' });
  });
}

/**
 * Runs a line in the command line as a player would, answering `y` to a question. Returns what
 * the command line said if it stayed open (it is then closed), or '' when the command closed it.
 */
export async function command(line: string): Promise<string> {
  act(() => void openCommandLine());
  await enter(line);
  if (screen.queryByRole('combobox', { name: /Type y to confirm/ })) await enter('y');
  if (!isCommandLineOpen()) return '';
  const items = within(screen.getByRole('list', { name: 'Results' })).getAllByRole('listitem');
  const said = [...items.at(-1)!.querySelectorAll('p')].at(-1)?.textContent ?? '';
  act(() => closeCommandLine());
  return said;
}
