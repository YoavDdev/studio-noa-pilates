import { Chip, type ChipTone } from '@/components/site'
import { STATUS_LABEL, type UserStatus } from './model'

const TONE: Record<UserStatus, ChipTone> = {
  admin: 'solid',
  subscriber: 'gold',
  manual: 'gold',
  cancelled: 'outline',
  trial: 'outline',
  trial_expired: 'paper',
  suspended: 'paper',
  ended: 'paper',
  free: 'paper',
}

export function StatusChip({ status }: { status: UserStatus }) {
  return (
    <Chip tone={TONE[status]} size="sm">
      {STATUS_LABEL[status]}
    </Chip>
  )
}
