import test from 'node:test'
import assert from 'node:assert/strict'
import { authenticate } from '../src/authentication.ts'

const email = 'example@example.com'
const password = 'a long password  '
const token = '123456'
const ok = { data: { session: { user: { email } } }, error: null }
const run = (auth, action, values = {}) =>
  authenticate(auth, new URLSearchParams({ email, action, ...values }))

test('password sign-in preserves whitespace, requires a session and ignores client redirects', async () => {
  const auth = { signInWithPassword: async input => {
    assert.deepEqual(input, { email, password })
    return ok
  }}
  assert.equal(await run(auth, 'password', {password, next:'https://example.com'}), '/workspace')
  assert.equal(await run({signInWithPassword:async()=>({data:{session:null},error:{}})},'password',{password}),'/login?error=credentials')
})

test('new registrations validate the password and require email confirmation without a session', async () => {
  assert.equal(await run({},'register',{password:'short'}),'/login?mode=register&error=length')
  const auth = { signUp:async()=>({data:{session:null},error:null}) }
  assert.equal(await run(auth,'register',{password}),'/login?mode=confirm')
  for(const [action,type] of [['confirm','signup'],['verify','email']]){
    assert.equal(await run({verifyOtp:async input=>{
      assert.deepEqual(input,{email,token,type})
      return ok
    }},action,{token}),'/workspace')
  }
})

test('password recovery requires a valid recovery code before updating credentials', async () => {
  let updates=0
  const auth={
    verifyOtp:async input=>{
      assert.equal(input.type,'recovery')
      return input.token===token ? ok : {data:{session:null},error:{}}
    },
    updateUser:async input=>{updates++;assert.deepEqual(input,{password});return ok},
  }
  assert.equal(await run(auth,'reset',{token:'999999',password}),'/login?mode=reset&error=code')
  assert.equal(updates,0)
  assert.equal(await run(auth,'reset',{token,password}),'/workspace')
  assert.equal(updates,1)
})

test('reset requests do not disclose whether an email exists',async()=>{
  for(const error of [null,{}]){
    assert.equal(await run({resetPasswordForEmail:async()=>({error})},'forgot'),'/login?mode=reset')
  }
})

test('Google OAuth uses a fixed callback and only redirects to the configured provider',async()=>{
  process.env.GOOGLE_AUTH_ENABLED='true'
  process.env.SUPABASE_URL='https://project.example.org'
  const google=url=>run({signInWithOAuth:async input=>{
    assert.equal(input.provider,'google')
    assert.ok(input.options.redirectTo.endsWith('/api/auth/callback'))
    return {data:{url},error:null}
  }},'google')
  assert.equal(await google('https://other.example.org/login'),'/login?error=google')
  assert.equal(await google('https://project.example.org/login'),'https://project.example.org/login')
})
