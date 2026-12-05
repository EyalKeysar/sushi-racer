import { openCommandLine, useCommandLineBlockedReason } from '../../commands/commandLineStore';

function PromptIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 10l3 2-3 2M12 15h5" />
    </svg>
  );
}

/** Opens the command line; says why when it cannot open. */
export function CommandLineButton() {
  const blocked = useCommandLineBlockedReason();
  return (
    <button
      type="button"
      onClick={() => openCommandLine()}
      disabled={!!blocked}
      aria-label="Command line"
      aria-keyshortcuts="Control+K"
      title={blocked ?? 'Command line (Ctrl+K)'}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-text hover:bg-surface-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <PromptIcon />
    </button>
  );
}
