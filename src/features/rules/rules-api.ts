import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';

type ApiHouseRules =
  paths['/api/v1/house-rules']['get']['responses'][200]['content']['application/json'];

const HouseRules = z.object({
  /** Plain text, one rule per line. */
  content: z.string(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<ApiHouseRules>;

export const rulesKey = ['house-rules'] as const;

export const readRules = () => callApi('/house-rules', HouseRules);

export const writeRules = (content: string) =>
  callApi('/house-rules', HouseRules, { method: 'PUT', body: { content } });
