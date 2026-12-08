import { Link } from 'react-router';
import { PLATE_RIMS } from '@sushi/shared';
import { Sushi } from '../components/sushi/Sushi';
import { buttonClasses } from '../components/ui/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** DESIGN §4.11 – 404 with one inari slowly spinning on its plate. */
export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex flex-col items-center gap-6 py-8 text-center">
      <div className="slow-spin">
        <Sushi kind="inari" rim={PLATE_RIMS[0]} size={128} decorative />
      </div>
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        This plate went around the belt and never came back.
      </h1>
      <Link to="/" className={buttonClasses('primary')}>
        Back home
      </Link>
    </div>
  );
}
