import test from 'node:test'
import assert from 'node:assert/strict'
import {socialAccounts} from '../src/social.ts'

const settings={owner:{profileId:'p1',key:'test-only'}}
const account={id:'abc',platform:'instagram',username:'demo',status:'connected',profileId:'p1'}
const call=(params,request)=>socialAccounts('owner',new URLSearchParams(params),settings,request)

test('connect uses the workspace profile and an HTTPS authorization URL',async()=>{
  const result=await call({action:'connect',platform:'instagram',profileId:'other'},async(url,init)=>{
    assert.equal(JSON.parse(init.body).profileId,'p1')
    return Response.json({id:'c1',profileId:'p1',authUrl:'https://example.org/login'})
  })
  assert.equal(result.connectionId,'c1')
  assert.equal(result.authUrl,'https://example.org/login')
  await assert.rejects(call({action:'connect',platform:'instagram'},async()=>Response.json({id:'c1',profileId:'p1',authUrl:'javascript:invalid'})))
})
test('list paginates and strips private fields',async()=>{
  const result=await call({},async url=>Response.json(url.includes('cursor=two')?
    {data:[{...account,token:'private'}],pagination:{hasMore:false}}:
    {data:[],pagination:{hasMore:true,nextCursor:'two'}}))
  assert.deepEqual(result.accounts,[{id:'abc',platform:'instagram',username:'demo',status:'connected'}])
})
test('only disconnect an account verified in this profile',async()=>{
  let deleted=0
  const request=async(url,init)=>{
    if(init.method==='DELETE'){deleted++;return Response.json({status:'queued'})}
    return Response.json({data:[account],pagination:{hasMore:false}})
  }
  await assert.rejects(call({action:'disconnect',id:'other'},request))
  assert.equal(deleted,0)
  assert.deepEqual(await call({action:'disconnect',id:'abc'},request),{pending:true})
  assert.equal(deleted,1)
})
test('reject cross-profile reads and unconfigured workspaces',async()=>{
  await assert.rejects(call({},async()=>Response.json({data:[{...account,profileId:'other'}]})))
  assert.equal((await socialAccounts('other',new URLSearchParams(),settings)).configured,false)
})

test('connection status returns no authorization URL or provider credentials',async()=>{
  const status=await call({action:'status',connectionId:'c1'},async url=>{
    assert.equal(url,'https://api.zernio.com/v2/connections/c1')
    return Response.json({id:'c1',profileId:'p1',status:'connected',token:'secret'})
  })
  assert.deepEqual(status,{status:'connected'})
})
test('reject unrelated or invalid connection IDs',async()=>{
  for(const connectionId of ['c2','../other']){
    await assert.rejects(call({action:'status',connectionId},async()=>
      Response.json({id:'c2',profileId:'other',status:'connected'})))
  }
})
