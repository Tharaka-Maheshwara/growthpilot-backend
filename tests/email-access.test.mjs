import assert from 'node:assert/strict'
import test from 'node:test'
import { emailAccess } from '../src/email-access.ts'

const form = (action, values = {}) => new URLSearchParams({email:'sample@example.com',action,...values})

test('dialog sign-in cannot create an account',async()=>{
  const result=await emailAccess({signInWithOtp:async({options})=>{
    assert.deepEqual(options,{shouldCreateUser:false})
    return {error:null}
  }},form('signin'))
  assert.equal(result.step,'verify')
})

test('business registration requires acknowledgement and defaults to no marketing',async()=>{
  const fields={name:'Example',business:'Sample Cafe',category:'Cafe'}
  assert.equal((await emailAccess({},form('register',fields))).status,400)
  const result=await emailAccess({signInWithOtp:async({options})=>{
    assert.equal(options.shouldCreateUser,true)
    assert.equal(options.data.business_name,'Sample Cafe')
    assert.equal(options.data.updates_opt_in,false)
    return {error:null}
  }},form('register',{...fields,privacy:'on'}))
  assert.equal(result.step,'verify')
})

test('only a verified session opens the workspace',async()=>{
  for(const session of [null,{user:{}}]){
    const result=await emailAccess({verifyOtp:async()=>({data:{session},error:null})},form('verify',{token:'123456'}))
    assert.equal(result.step,session?'complete':'retry')
  }
})
