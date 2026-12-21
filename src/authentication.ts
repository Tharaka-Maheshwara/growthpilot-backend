import type { SupabaseClient } from '@supabase/supabase-js'
import { origin } from './session.ts'

type Auth = SupabaseClient['auth']

// Destinations are chosen by the server. Never forward a client-supplied return URL.
export async function authenticate(auth: Auth, form: URLSearchParams): Promise<string> {
  const action = form.get('action') || (form.has('token') ? 'verify' : 'send')
  if (action === 'google') {
    if (process.env.GOOGLE_AUTH_ENABLED !== 'true') return '/login?error=google'
    const { data, error } = await auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: origin + '/api/auth/callback', skipBrowserRedirect: true },
    })
    if (error || !data.url || new URL(data.url).origin !== new URL(process.env.SUPABASE_URL!).origin)
      return '/login?error=google'
    return data.url
  }

  const email = form.get('email')?.trim() ?? ''
  const password = form.get('password') ?? ''
  const token = form.get('token')?.trim() ?? ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) return '/login?error=email'

  switch (action) {
    case 'password': {
      if (!password || password.length > 256) return '/login?error=credentials'
      const { data, error } = await auth.signInWithPassword({ email, password })
      return error || !data.session ? '/login?error=credentials' : '/workspace'
    }
    case 'register': {
      if (password.length < 12 || password.length > 256) return '/login?mode=register&error=length'
      const { data, error } = await auth.signUp({ email, password })
      if (error) return '/login?mode=register&error=signup'
      return data.session ? '/workspace' : '/login?mode=confirm'
    }
    case 'forgot': {
      // Use the same response whether or not the address has an account.
      await auth.resetPasswordForEmail(email)
      return '/login?mode=reset'
    }
    case 'reset': {
      if (password.length < 12 || password.length > 256) return '/login?mode=reset&error=length'
      if (!/^\d{6,10}$/.test(token)) return '/login?mode=reset&error=code'
      const { data, error } = await auth.verifyOtp({ email, token, type: 'recovery' })
      if (error || !data.session) return '/login?mode=reset&error=code'
      const updated = await auth.updateUser({ password })
      if (updated.error) {
        await auth.signOut({ scope: 'local' })
        return '/login?mode=forgot&error=reset'
      }
      return '/workspace'
    }
    case 'confirm':
    case 'verify': {
      const retry = '/login?mode=' + action + '&error=code'
      if (!/^\d{6,10}$/.test(token)) return retry
      const { data, error } = await auth.verifyOtp({
        email, token, type: action === 'confirm' ? 'signup' : 'email',
      })
      return error || !data.session ? retry : '/workspace'
    }
    case 'send': {
      const { error } = await auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
      return error ? '/login?mode=send&error=send' : '/login?mode=verify'
    }
    case 'resend': {
      await auth.resend({ type: 'signup', email })
      return '/login?mode=confirm'
    }
    default:
      return '/login?error=credentials'
  }
}
