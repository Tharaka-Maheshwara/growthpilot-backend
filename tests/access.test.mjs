import test from 'node:test'
import assert from 'node:assert/strict'
delete process.env.SUPABASE_URL
delete process.env.APP_ORIGIN
const {createApi}=await import('../src/api.ts')
test('unconfigured API fails closed', async t=>{
  const api=createApi()
  await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve))
  t.after(()=>api.close())
  const url='http://127.0.0.1:'+api.address().port
  assert.deepEqual(await (await fetch(url+'/api/health')).json(),{ready:false})
  assert.equal((await fetch(url+'/api/workspace')).status,503)
  for(const route of ['save','logout','login']){
    const post=origin=>fetch(url+'/api/'+route,{method:'POST',headers:{origin},body:new URLSearchParams()})
    assert.equal((await post('https://example.com')).status,403)
    assert.equal((await post('http://127.0.0.1:3220')).status,503)
  }
})
