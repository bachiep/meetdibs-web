import { Tag } from '../../shared/ui/tag';
import { statusNames, type Status } from './rooms-api';

const kinds = { ACTIVE: 'good', MAINTENANCE: 'warn', INACTIVE: 'flat' } as const;

/** Of a room or a device. */
export const StatusTag = ({ status }: { status: Status }) => (
  <Tag kind={kinds[status]}>{statusNames[status]}</Tag>
);
