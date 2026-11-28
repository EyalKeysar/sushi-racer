import { useIdentity } from '../../context/IdentityContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Spinner } from '../ui/Spinner';

/** Shown until a race is joined. Explains itself if the server can't be reached at all. */
export function JoiningCard() {
  const { identity, error, refresh } = useIdentity();
  if (!identity && error) {
    return (
      <Card role="alert" className="flex flex-wrap items-center justify-between gap-4">
        <p>{error}</p>
        <Button onClick={() => void refresh()}>Try again</Button>
      </Card>
    );
  }
  return (
    <Card role="status" className="flex items-center gap-3 text-muted">
      <Spinner /> Finding a table…
    </Card>
  );
}
