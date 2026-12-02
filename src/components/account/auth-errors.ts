/** Supabase auth errors → clear Hebrew (feminine address), one sentence each. */

export type AuthFlow = 'login' | 'register' | 'forgot' | 'reset' | 'google'

const FALLBACK: Record<AuthFlow, string> = {
  login: 'לא הצלחנו לחבר אותך. נסי שוב בעוד רגע.',
  register: 'ההרשמה לא הושלמה. נסי שוב בעוד רגע.',
  forgot: 'לא הצלחנו לשלוח את המייל. נסי שוב בעוד רגע.',
  reset: 'לא הצלחנו לעדכן את הסיסמה. נסי שוב בעוד רגע.',
  google: 'הכניסה עם Google לא הצליחה. נסי שוב.',
}

export function authErrorMessage(error: unknown, flow: AuthFlow): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  const code = (error as { code?: string } | null)?.code ?? ''
  const status = (error as { status?: number } | null)?.status
  const m = `${code} ${raw}`.toLowerCase()

  if (m.includes('supabase not configured')) return 'ההתחברות אינה זמינה כרגע. נסי שוב מאוחר יותר.'
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed')) {
    return 'אין חיבור לשרת. בדקי את החיבור לאינטרנט ונסי שוב.'
  }
  if (m.includes('invalid login credentials') || m.includes('invalid_credentials')) {
    return 'האימייל או הסיסמה שגויים. אם נרשמת עם Google — היכנסי דרך כפתור Google שלמטה.'
  }
  if (m.includes('email not confirmed') || m.includes('email_not_confirmed')) {
    return 'עוד לא אישרת את כתובת האימייל. חפשי את מייל האישור בתיבת הדואר (וגם בספאם) ולחצי על הקישור.'
  }
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user_already_exists') || m.includes('email_exists')) {
    return 'כתובת האימייל הזו כבר רשומה. אם נרשמת עם Google — היכנסי דרך כפתור Google.'
  }
  if (status === 429 || m.includes('rate limit') || m.includes('rate_limit') || m.includes('for security purposes')) {
    return 'יותר מדי ניסיונות בזמן קצר. המתיני כמה דקות ונסי שוב.'
  }
  if (m.includes('same_password') || m.includes('should be different')) {
    return 'הסיסמה החדשה צריכה להיות שונה מהסיסמה הקודמת.'
  }
  if (m.includes('weak_password') || m.includes('password should be')) {
    // Also what Supabase answers when the password appears in known leaks (leaked-password protection is on).
    return 'הסיסמה הזו חלשה מדי או מוכרת מדליפות סיסמאות. בחרי סיסמה אחרת, ייחודית, של 6 תווים לפחות.'
  }
  if (m.includes('validate email') || m.includes('email_address_invalid') || m.includes('invalid email') || m.includes('invalid format')) {
    return 'כתובת האימייל אינה תקינה.'
  }
  if (m.includes('session missing') || m.includes('session_not_found') || m.includes('otp_expired') || m.includes('expired') || m.includes('invalid token')) {
    return 'הקישור אינו תקף או שפג תוקפו. בקשי קישור חדש.'
  }
  if (m.includes('signup') && m.includes('disabled')) return 'ההרשמה סגורה כרגע.'
  return FALLBACK[flow]
}
