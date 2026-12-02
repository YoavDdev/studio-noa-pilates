import { Chip, type ChipTone } from '@/components/site'
import { STATUS_LABEL, type UserStatus } from './model'

const TONE: Record<UserStatus, ChipTone> = {
  admin: 'solid',
  paying: 'gold',
  manual: 'outline',
  cancelled: 'outline',
  trial: 'outline',
  payment_failed: 'paper',
  suspended: 'paper',
  trial_expired: 'paper',
  ended: 'paper',
  free: 'paper',
}

/** The two states that need someone's attention get the danger colour. */
const ALERT: Partial<Record<UserStatus, true>> = { payment_failed: true, suspended: true }

export function StatusChip({ status }: { status: UserStatus }) {
  return (
    <Chip tone={TONE[status]} size="sm" className={ALERT[status] ? 'adm-chip-alert' : undefined}>
      {STATUS_LABEL[status]}
    </Chip>
  )
}
