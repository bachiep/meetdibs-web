import { z } from 'zod';
import { ApiFailure } from './api';

const Fields = z.object({ fields: z.array(z.object({ path: z.string(), reason: z.string() })) });

/** Whether the API refused this field for this reason. */
export function hasProblem(error: Error | null, field: string, problem: string): boolean {
  if (!(error instanceof ApiFailure)) return false;
  const details = Fields.safeParse(error.details);
  return (
    details.success &&
    details.data.fields.some(({ path, reason }) => path === field && reason === problem)
  );
}

/** Whether the API refused this field because its value is already in use. */
export const isTaken = (error: Error | null, field: string) => hasProblem(error, field, 'taken');
