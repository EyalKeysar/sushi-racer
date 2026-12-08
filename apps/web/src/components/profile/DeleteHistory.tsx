import { useState } from 'react';
import { keyStore } from '../../lib/keyStore';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';

/** On your own profile: forget how you type each key. */
export function DeleteHistory() {
  const [asking, setAsking] = useState(false);
  const toast = useToast();

  async function clear() {
    setAsking(false);
    try {
      await keyStore.clear();
      toast.show('Typing history deleted');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not delete it');
    }
  }

  return (
    <Card className="flex flex-wrap items-center gap-4">
      <p className="mr-auto text-muted">
        Your typing history (errors and speed per key) helps the coach find your weak spots.
      </p>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Delete my typing history
      </Button>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Delete typing history?">
        <p className="text-muted">
          The coach starts again from nothing. Your results and stats stay.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setAsking(false)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => void clear()}>
            Delete history
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}
