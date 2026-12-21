import type { SupabaseClient } from '@supabase/supabase-js'

export async function emailAccess(auth: SupabaseClient['auth'], form: URLSearchParams) {
  const read = (name: string) => form.get(name)?.trim() ?? ''
  const email = read('email')
  const action = read('action')
  const invalid = { status: 400, step: 'invalid' }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) return invalid

  if (action === 'verify') {
    const token = read('token')
    if (!/^\d{6,10}$/.test(token)) return invalid
    const { data, error } = await auth.verifyOtp({ type: 'email', email, token })
    return !error && data.session
      ? { status: 200, step: 'complete' }
      : { status: 400, step: 'retry' }
  }

  if (action !== 'register' && action !== 'signin') return invalid
  const register = action === 'register'
  const profile = {
    full_name: read('name'),
    business_name: read('business'),
    business_type: read('category'),
    facebook_page: read('facebook'),
    instagram: read('instagram'),
    whatsapp: read('whatsapp'),
    updates_opt_in: read('updates') === 'on',
    privacy_acknowledged_at: new Date().toISOString(),
  }
  if (register) {
    const required = [profile.full_name, profile.business_name, profile.business_type]
    if (read('privacy') !== 'on' || required.some(value => !value || value.length > 80) ||
        profile.facebook_page.length > 200 || profile.instagram.length > 200 ||
        (profile.whatsapp && !/^\+?[0-9 ()-]{7,24}$/.test(profile.whatsapp))) return invalid
  }

  const { error } = await auth.signInWithOtp({
    email,
    options: register ? { shouldCreateUser: true, data: profile } : { shouldCreateUser: false },
  })
  if (error?.status === 429) return { status: 429, step: 'limit' }
  if (error && error.code !== 'otp_disabled') return { status: 503, step: 'unavailable' }
  return { status: 200, step: 'verify' }
}
