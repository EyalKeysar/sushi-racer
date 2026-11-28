/**
 * DESIGN §4.7 – copy text. The async clipboard API only exists on HTTPS/localhost, so LAN
 * installs over plain HTTP fall back to selecting an input and `execCommand('copy')`.
 */
export async function copyText(text: string, input?: HTMLInputElement | null): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy path
    }
  }
  const el = input ?? document.createElement('textarea');
  const temporary = !input;
  if (temporary) {
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
  }
  el.focus();
  el.select();
  let ok: boolean;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  if (temporary) el.remove();
  return ok;
}
