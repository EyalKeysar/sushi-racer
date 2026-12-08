import { useState } from 'react';
import { Link } from 'react-router';
import { contrastProblems, parseThemeSpec, type ThemeDTO } from '@sushi/shared';
import { ConfirmDialog } from '../components/admin/shared';
import { ColorEditor } from '../components/themes/ColorEditor';
import { FileButtons } from '../components/themes/FileButtons';
import { Gallery } from '../components/themes/Gallery';
import { Preview } from '../components/themes/Preview';
import { ThemeFields } from '../components/themes/ThemeFields';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useIdentity } from '../context/IdentityContext';
import { usePrefs } from '../context/PrefsContext';
import { useThemeDraft } from '../hooks/useThemeDraft';
import { themeStudioCommands } from '../commands/pages/themeStudio';
import { useCommands } from '../commands/useCommands';
import { CLASSIC_THEMES } from '../themes/classic';
import { localThemeId } from '../themes/custom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /themes/studio – make a look of your own, and share it. */
export function ThemeStudioPage() {
  useDocumentTitle('Theme studio');
  const { identity } = useIdentity();
  const { worlds, applyCustom } = usePrefs();
  const studio = useThemeDraft();
  const { draft, saved, note, busy } = studio;
  const [doomed, setDoomed] = useState<ThemeDTO | null>(null);
  const account = identity?.kind === 'user';
  const parsed = parseThemeSpec(draft);
  const invalid = 'error' in parsed ? parsed.error : null;
  const problems = contrastProblems(draft.colors);
  useCommands(
    themeStudioCommands({
      draft,
      change: studio.change,
      account,
      invalid,
      saved,
      save: studio.save,
      use: studio.use,
      remove: studio.remove,
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Theme studio
      </h1>

      <Card className="flex flex-col gap-4">
        <ThemeFields
          draft={draft}
          onChange={studio.change}
          bases={[...CLASSIC_THEMES, ...worlds]}
          onStartFrom={studio.startFrom}
        />
        <div className="flex flex-wrap gap-2">
          <Button disabled={!!invalid} onClick={studio.use}>
            Use this theme
          </Button>
          {account && (
            <>
              <Button
                variant="secondary"
                disabled={!!invalid || busy}
                onClick={() => void studio.save(saved?.shared ?? false)}
              >
                Save
              </Button>
              <Button
                variant="secondary"
                disabled={!!invalid || busy || (!saved?.shared && problems.length > 0)}
                onClick={() => void studio.save(!saved?.shared)}
              >
                {saved?.shared ? 'Stop sharing' : 'Share on this server'}
              </Button>
            </>
          )}
          <FileButtons
            spec={draft}
            disabled={!!invalid}
            onImport={(result) => {
              if ('error' in result) {
                studio.setNote({ kind: 'error', text: `Not imported: ${result.error}` });
                return;
              }
              studio.change({ ...result, id: localThemeId() });
              studio.setNote({ kind: 'status', text: `Imported “${result.name}”.` });
            }}
          />
        </div>
        {!account && (
          <p className="text-sm text-muted">
            <Link to="/login?next=/themes/studio" className="text-link underline">
              Log in
            </Link>{' '}
            to save themes on this server and share them.
          </p>
        )}
        {invalid && (
          <p role="alert" className="text-sm text-error">
            {invalid}
          </p>
        )}
        {note && (
          <p
            role={note.kind === 'error' ? 'alert' : 'status'}
            className={`text-sm ${note.kind === 'error' ? 'text-error' : 'text-muted'}`}
          >
            {note.text}
          </p>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <ColorEditor
            colors={draft.colors}
            onChange={(colors) => studio.change({ ...draft, colors })}
          />
        </Card>
        <div className="flex flex-col gap-4 lg:sticky lg:top-20">
          <Preview spec={draft} />
          <Card aria-live="polite">
            <h2 className="font-display text-lg font-semibold">Readability</h2>
            {problems.length === 0 ? (
              <p className="text-muted">Everything is easy to read.</p>
            ) : (
              <>
                <p className="text-muted">Fix these before sharing:</p>
                <ul aria-label="Contrast problems" className="list-disc pl-5 text-sm text-error">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </div>
      </div>

      {studio.themes && (
        <Gallery
          themes={studio.themes}
          account={account}
          onEdit={studio.edit}
          onCopy={studio.startFrom}
          onUse={applyCustom}
          onDelete={setDoomed}
        />
      )}
      {doomed && (
        <ConfirmDialog
          title={`Delete ${doomed.spec.name}?`}
          confirmLabel="Delete theme"
          onCancel={() => setDoomed(null)}
          onConfirm={async () => {
            await studio.remove(doomed);
            setDoomed(null);
          }}
        >
          <p className="text-muted">It disappears for everyone on this server.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
