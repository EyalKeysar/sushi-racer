import { useRef, useState } from 'react';
import { validatePassage, type StudioPreviewDTO } from '@sushi/shared';
import { ImportForm, STUDIO_FILE_ID, STUDIO_TEXT_ID } from '../components/studio/ImportForm';
import { action } from '../commands/page';
import { useCommands } from '../commands/useCommands';
import { MyPassages } from '../components/studio/MyPassages';
import { PublishForm, type PublishDetails } from '../components/studio/PublishForm';
import { DRAFTS_PER_PAGE, ReviewList, type Draft } from '../components/studio/ReviewList';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useStudioAccess } from '../hooks/useStudioAccess';
import { apiPost } from '../lib/api';
import { NotFoundPage } from './NotFoundPage';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function Studio() {
  useDocumentTitle('Studio');
  const toast = useToast();
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [dropped, setDropped] = useState(0);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<'preview' | 'publish' | null>(null);
  /** changes after each publish: clears the import and reloads your passages */
  const [round, setRound] = useState(0);
  const nextKey = useRef(0);
  const invalid = drafts?.filter((d) => validatePassage(d) !== null).length ?? 0;
  const failed = (e: unknown) => toast.show(e instanceof Error ? e.message : 'That did not work');

  async function preview(text: string) {
    setBusy('preview');
    try {
      const res = await apiPost<StudioPreviewDTO>('/api/studio/preview', { text });
      setDrafts(res.passages.map((p) => ({ key: nextKey.current++, text: p.text })));
      setDropped(res.dropped);
      setPage(1);
    } catch (e) {
      failed(e);
    }
    setBusy(null);
  }

  async function publish(details: PublishDetails) {
    if (!drafts) return;
    setBusy('publish');
    try {
      const { created } = await apiPost<{ created: number }>('/api/studio/publish', {
        ...details,
        passages: drafts.map((d) => ({ text: d.text })),
      });
      toast.show(`Published ${created} ${created === 1 ? 'passage' : 'passages'}`);
      setDrafts(null);
      setRound((r) => r + 1);
    } catch (e) {
      failed(e);
    }
    setBusy(null);
  }

  useCommands([
    action(
      ['new'],
      'Start again with new text',
      () => {
        setDrafts(null);
        setRound((r) => r + 1);
        // the import form is remounted: reach for its text box once it is there
        setTimeout(() => document.getElementById(STUDIO_TEXT_ID)?.focus());
      },
      {
        confirm: () =>
          drafts && drafts.length > 0
            ? `Throw away the ${drafts.length} passages you are checking?`
            : null,
      },
    ),
    action(['import'], 'Choose a .txt file to import', () =>
      document.getElementById(STUDIO_FILE_ID)?.click(),
    ),
  ]);

  function showInvalid() {
    const first = drafts?.findIndex((d) => validatePassage(d) !== null) ?? -1;
    if (first >= 0) setPage(Math.floor(first / DRAFTS_PER_PAGE) + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Passage studio
      </h1>
      <ImportForm
        key={`import-${round}`}
        busy={busy === 'preview'}
        onPreview={(text) => void preview(text)}
      />
      {drafts && (
        <>
          <section aria-labelledby="studio-review" className="flex flex-col gap-3">
            <h2 id="studio-review" className="font-display text-xl font-semibold">
              2. Check the passages
            </h2>
            <p role="status" className="text-muted">
              {drafts.length === 0
                ? 'No passages: the text needs whole sentences adding up to 150 characters.'
                : `${drafts.length} ${drafts.length === 1 ? 'passage' : 'passages'}.`}
              {dropped > 0 &&
                ` ${dropped} ${dropped === 1 ? 'sentence' : 'sentences'} did not fit.`}
            </p>
            <ReviewList drafts={drafts} page={page} onPage={setPage} onChange={setDrafts} />
          </section>
          {drafts.length > 0 && (
            <PublishForm
              count={drafts.length}
              invalid={invalid}
              busy={busy === 'publish'}
              onShowInvalid={showInvalid}
              onPublish={(details) => void publish(details)}
            />
          )}
        </>
      )}
      <MyPassages key={`mine-${round}`} />
    </div>
  );
}

/** /studio – import, review and publish your own text. */
export function StudioPage() {
  const allowed = useStudioAccess();
  if (allowed === null) return <Spinner />;
  return allowed ? <Studio /> : <NotFoundPage />;
}
