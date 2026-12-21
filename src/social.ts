import { randomUUID } from 'node:crypto'

export const networks = {
  facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube',
  linkedin: 'LinkedIn', twitter: 'X', threads: 'Threads', pinterest: 'Pinterest',
  whatsapp: 'WhatsApp Business', bluesky: 'Bluesky', reddit: 'Reddit',
}

type Account = {id:string; platform:string; username:string; status:string; profileId:string}
type Page = {data:Account[]; pagination:{hasMore:boolean;nextCursor?:string}}
type Settings = Record<string,{profileId:string;key:string}>

export async function socialAccounts(workspaceId:string, form:URLSearchParams,
  settings:Settings=JSON.parse(process.env.SOCIAL_PROFILES || '{}'), request=fetch) {
  const config=settings[workspaceId]
  if(!config?.key || !config.profileId) return {configured:false,networks,accounts:[]}
  const {profileId,key}=config
  if(Object.values(settings).filter(item=>item.profileId===profileId).length!==1)
    throw Error('Shared profile configuration')

  async function api<T>(path:string, method='GET', body?:object):Promise<T>{
    const response=await request('https://api.zernio.com/v2/'+path,{
      method,redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+key,...(method==='GET'?{}:{
        'Content-Type':'application/json','Idempotency-Key':randomUUID(),
      })},
      body:body?JSON.stringify(body):undefined,
    })
    if(!response.ok) throw Error('Social provider unavailable')
    return response.json() as Promise<T>
  }

  const action=form.get('action')
  if(action==='status'){
    const id=form.get('connectionId') || ''
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw Error('Invalid connection ID')
    const result=await api<{id:string;profileId:string;status:string}>('connections/'+id)
    if(result.profileId!==profileId || result.id!==id) throw Error('Unexpected connection')
    return {status:result.status}
  }
  if(action==='connect'){
    const platform=form.get('platform') || ''
    if(!Object.hasOwn(networks,platform)) throw Error('Unknown platform')
    const connection=await api<{id:string;authUrl:string;profileId:string}>('connections','POST',{
      platform,profileId,...(platform==='whatsapp'?{signup:'hosted'}:{}),
    })
    const url=new URL(connection.authUrl)
    if(!connection.id || connection.profileId!==profileId || url.protocol!=='https:' || url.username || url.password) throw Error('Invalid connection')
    return {authUrl:url.href,connectionId:connection.id}
  }

  const accounts:Omit<Account,'profileId'>[]=[]
  const query=new URLSearchParams({profileId})
  const seen=new Set<string>()
  while(true){
    const page=await api<Page>('accounts?'+query)
    for(const account of page.data){
      if(account.profileId!==profileId) throw Error('Unexpected account')
      const {id,platform,username,status}=account
      accounts.push({id,platform,username,status})
    }
    if(!page.pagination.hasMore) break
    const cursor=page.pagination.nextCursor
    if(!cursor || seen.has(cursor)) throw Error('Invalid pagination')
    seen.add(cursor)
    query.set('cursor',cursor)
  }
  if(action==='disconnect'){
    const account=accounts.find(item=>item.id===form.get('id'))
    if(!account || !/^[a-zA-Z0-9_-]+$/.test(account.id)) throw Error('Invalid account')
    await api('accounts/'+account.id,'DELETE')
    return {pending:true}
  }
  return {configured:true,networks,accounts}
}
