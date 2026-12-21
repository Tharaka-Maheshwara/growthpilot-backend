import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'

async function listen(server, t) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

test('Supabase HTTP exchange sets private cookies, verifies recovery and supports global logout', async t => {
  const calls = []
  const user = { id: 'example', email: 'client@example.com', aud: 'authenticated' }
  const provider = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    calls.push({ path: req.url, method: req.method, auth: req.headers.authorization, body })
    res.setHeader('Content-Type', 'application/json')
    if (req.url.startsWith('/auth/v1/logout')) return res.end('{}')
    if (req.url.startsWith('/auth/v1/user')) return res.end(JSON.stringify(user))
    if (req.url.startsWith('/auth/v1/signup')) return res.end(JSON.stringify(user))
    res.end(JSON.stringify({
      access_token: 'test-access', refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer', user,
    }))
  })
  process.env.SUPABASE_URL = await listen(provider, t)
  process.env.SUPABASE_PUBLISHABLE_KEY = 'test-only'
  process.env.APP_ORIGIN = 'https://studio.example.com'
  process.env.GOOGLE_AUTH_ENABLED = 'true'
  const { createApi } = await import('../src/api.ts')
  const api = await listen(createApi(), t)
  const post = (action, extra = {}, cookie = '', path = 'login') => fetch(api + '/api/' + path, {
    method: 'POST', redirect: 'manual', headers: {origin: process.env.APP_ORIGIN, cookie},
    body: new URLSearchParams({action, email: user.email, password: 'example-long-password', ...extra}),
  })
  const signup = await post('register')
  assert.equal(signup.headers.get('location'), '/login?mode=confirm')
  const login = await post('password')
  assert.equal(login.headers.get('location'), '/workspace')
  const cookie = login.headers.getSetCookie().find(item => item.startsWith('sb-') && item.includes('auth-token='))
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=Lax/i)
  assert.match(cookie, /Secure/i)
  const reset = await post('reset', {token: '123456'})
  assert.equal(reset.headers.get('location'), '/workspace')
  assert.ok(calls.some(c => c.path.startsWith('/auth/v1/user') && c.method === 'PUT' && c.auth === 'Bearer test-access'))
  const google = await post('google')
  const url = new URL(google.headers.get('location'))
  assert.equal(url.searchParams.get('provider'), 'google')
  assert.ok(url.searchParams.get('code_challenge'))
  assert.equal(url.searchParams.get('redirect_to'), process.env.APP_ORIGIN + '/api/auth/callback')
  const verifier = google.headers.getSetCookie().find(c => c.includes('code-verifier='))
  assert.ok(verifier)
  const callback = await fetch(api+'/api/auth/callback?code=sample',{
    redirect:'manual', headers:{cookie:google.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')},
  })
  assert.equal(callback.headers.get('location'),'/workspace')
  assert.ok(calls.some(c=>c.path.includes('grant_type=pkce')))
  const logout = await post('logout',{scope:'global'},cookie.split(';')[0],'logout')
  assert.equal(logout.headers.get('location'),'/login')
  assert.ok(calls.some(c => c.path.includes('/logout?scope=global')))
})
