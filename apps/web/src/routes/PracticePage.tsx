import { useEffect } from 'react';
import { Link } from 'react-router';
import { DEFAULT_SUSHI, encodeRules, type PassageDTO } from '@sushi/shared';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useApi } from '../hooks/useApi';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { PassageText } from '../components/race/PassageText';
import { useIdentity } from '../context/IdentityContext';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { useElapsed } from '../hooks/useElapsed';
import { PRACTICE_MODES, usePracticeMode } from '../hooks/usePracticeMode';
import { useSuddenStreak } from '../hooks/useSuddenStreak';
import { PracticeResults } from '../components/practice/PracticeResults';
import { SuddenOver } from '../components/practice/SuddenOver';
import { FogSelect } from '../components/race/FogSelect';
import { DifficultySelect } from '../components/practice/DifficultySelect';
import { LanguageSelect } from '../components/ui/LanguageSelect';
import { Tabs } from '../components/ui/Tabs';
import { formatDuration } from '../lib/format';
import { SoloStage } from '../components/session/SoloStage';
import { FingerGuide, FingerGuideToggle, useFingerGuide } from '../components/xray/FingerGuide';
import { Button, buttonClasses } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { keysTaken } from '../lib/keyboard';
import { practiceCommands } from '../commands/pages/practice';
import { useCommands } from '../commands/useCommands';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** DESIGN §4.6 – solo practice on one belt; spectator devices only read (DESIGN §8). */
export function PracticePage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle('Practice');
  return useSpectatorDevice() ? <ReadOnlyPractice /> : <Practice countdownMs={countdownMs} />;
}

function ReadOnlyPractice() {
  const { data, error } = useApi<{ passage: PassageDTO }>('/api/passages/random');
  return (
    <div className="flex flex-col gap-6">
      <SpectatorBanner />
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Omakase practice: just you and the belt.
      </h1>
      <Card className="flex flex-col gap-3">
        {data ? (
          <>
            <PassageText text={data.passage.text} committed={0} input="" />
            <p className="text-sm text-muted">
              {data.passage.title} — {data.passage.author} ({data.passage.year})
            </p>
          </>
        ) : (
          <p className="text-muted">{error ? error.message : 'Rolling a fresh passage…'}</p>
        )}
      </Card>
      <Link to="/" className={buttonClasses('secondary', 'md', 'self-start')}>
        Back home
      </Link>
    </div>
  );
}

function Practice({ countdownMs }: { countdownMs?: number }) {
  const practice = usePracticeMode();
  const { mode, setMode, fogLevel, setFogLevel, rules } = practice;
  const s = usePracticeSession(countdownMs, encodeRules(rules), practice.passageQuery);
  const sudden = useSuddenStreak(s.run, rules.suddenDeath);
  const { identity } = useIdentity();
  const [guide, setGuide] = useFingerGuide();
  const elapsed = useElapsed(s.perfGo, s.phase === 'racing');
  const finishedMs = s.result?.durationMs ?? null;
  useCommands(
    practiceCommands({ ...practice, phase: s.phase, newText: s.newText, retry: s.retry, setGuide }),
  );

  // Esc → new passage
  const newText = s.newText;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !keysTaken()) {
        e.preventDefault();
        newText();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newText]);

  const between =
    s.phase === 'finished' ? (
      <PracticeResults session={s} streak={rules.suddenDeath ? sudden.streak : null} />
    ) : s.phase === 'failed' ? (
      <SuddenOver streak={sudden.ended} best={sudden.best} onRetry={newText} />
    ) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          Omakase practice: just you and the belt.
        </h1>
        <span className="ml-auto font-mono text-lg tabular-nums" aria-label="Elapsed time">
          {formatDuration(finishedMs ?? elapsed)}
        </span>
        <Button variant="secondary" onClick={s.newText}>
          New text (Esc)
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Tabs label="Practice mode" options={PRACTICE_MODES} value={mode} onChange={setMode} />
        {mode === 'fog' && <FogSelect value={fogLevel} onChange={setFogLevel} />}
        {mode === 'code' ? (
          <LanguageSelect
            label="Language"
            value={practice.language}
            onChange={(language) => language && practice.setLanguage(language)}
          />
        ) : (
          <DifficultySelect value={practice.difficulty} onChange={practice.setDifficulty} />
        )}
        <FingerGuideToggle on={guide} onChange={setGuide} />
      </div>

      {s.phase === 'error' && (
        <Card role="alert" className="flex items-center justify-between gap-4">
          <p>{s.error}</p>
          <Button onClick={s.newText}>Try again</Button>
        </Card>
      )}

      {s.phase === 'loading' && (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> Rolling a fresh passage…
        </Card>
      )}

      {s.passage && s.phase !== 'loading' && s.phase !== 'error' && (
        <>
          <SoloStage
            run={s.run}
            racer={{
              cosmetics: identity?.cosmetics,
              displayName: identity?.displayName ?? 'You',
              sushi: identity?.sushi ?? DEFAULT_SUSHI,
              eliminated: rules.suddenDeath,
            }}
            placeholder={s.phase === 'countdown' ? 'Get ready…' : undefined}
            fog={rules.fog}
            kind={s.passage.kind}
            finishedSlot={<p className="font-medium text-correct">Finished! Nicely rolled.</p>}
            between={between}
          />
          {guide && (s.phase === 'countdown' || s.phase === 'racing') && (
            <FingerGuide next={s.passage.text[s.engine.progressChars]} />
          )}
          <p className="-ml-2 w-fit rounded-md bg-bg/85 px-2 text-sm text-muted">
            {s.passage.title} — {s.passage.author} ({s.passage.year})
          </p>
        </>
      )}
    </div>
  );
}
