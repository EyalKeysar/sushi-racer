import { useState, type FormEvent } from 'react';
import { NOTICE_MAX_LENGTH, NOTICE_MAX_MINUTES } from '@sushi/shared';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';
import { useAdminPost } from './shared';

/** A message shown to everyone who has the app open. */
export function NoticeTab() {
  const [message, setMessage] = useState('');
  const [minutes, setMinutes] = useState('5');
  const post = useAdminPost();
  const toast = useToast();
  const duration = Number(minutes);
  const valid =
    message.trim().length > 0 &&
    Number.isInteger(duration) &&
    duration >= 1 &&
    duration <= NOTICE_MAX_MINUTES;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    if (await post('/notice', { message: message.trim(), minutes: duration })) {
      toast.show('Broadcast sent');
    }
  }

  async function clear() {
    if (await post('/notice/clear')) toast.show('Broadcast cleared');
  }

  return (
    <Card>
      <form onSubmit={(e) => void send(e)} className="flex max-w-xl flex-col gap-4">
        <TextField
          label="Message"
          value={message}
          maxLength={NOTICE_MAX_LENGTH}
          onChange={(e) => setMessage(e.target.value)}
        />
        <TextField
          label="Minutes"
          type="number"
          min={1}
          max={NOTICE_MAX_MINUTES}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className="w-32"
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={!valid}>
            Send
          </Button>
          <Button variant="secondary" onClick={() => void clear()}>
            Clear
          </Button>
        </div>
      </form>
    </Card>
  );
}
