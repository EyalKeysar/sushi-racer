import type { TextKind } from '@sushi/shared';
import { CodeText } from './CodeText';
import { PassageText, type PassageTextProps } from './PassageText';

/** A passage, shown the way its kind is typed. */
export function PassageView({ kind = 'prose', ...props }: PassageTextProps & { kind?: TextKind }) {
  return kind === 'code' ? <CodeText {...props} /> : <PassageText {...props} />;
}
