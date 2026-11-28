import type { ReactNode } from 'react';
import { LogoIcon } from '../sushi/LogoIcon';
import { Card } from '../ui/Card';

/** DESIGN §4.8 – centred 420 px card used by login and signup. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mx-auto mt-8 flex w-full max-w-[420px] flex-col gap-4 sm:mt-16">
      <div className="flex flex-col items-center gap-2 text-center">
        <LogoIcon size={48} />
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          {title}
        </h1>
      </div>
      {children}
    </Card>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-error-bg px-3 py-2 text-sm text-error">
      {message}
    </p>
  );
}
