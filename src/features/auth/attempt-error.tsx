import { ApiFailure } from '../../shared/api';
import { Notice } from '../../shared/ui/notice';

/** Says how long to wait when there were too many attempts. */
export function AttemptError({ error, tooMany }: { error: Error; tooMany: string }) {
  const seconds = error instanceof ApiFailure ? error.details.retryAfterSeconds : undefined;
  if (typeof seconds !== 'number') return <Notice kind="error">{error.message}</Notice>;
  return (
    <Notice kind="warning">
      {tooMany} Thử lại sau {Math.ceil(seconds / 60)} phút.
    </Notice>
  );
}
