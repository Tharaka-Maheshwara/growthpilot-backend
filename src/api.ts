import { emailAccess } from './email-access.ts'
import { authenticate } from './authentication.ts'
import {socialAccounts} from './social.ts'
import {createServer} from 'node:http'
import {origin,ready,session} from './session.ts'

export function createApi(){
  return createServer(async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    function json(status:number,body:unknown){
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(body))
    }
    function redirect(location:string){
      res.writeHead(303,{Location:location})
      res.end()
    }
    try{
      const route=req.url
      if(req.method==='GET' && route==='/api/health') return json(200,ready ? {ready,google:process.env.GOOGLE_AUTH_ENABLED==='true'} : {ready})
      const callback = req.method === 'GET' && route?.split('?')[0] === '/api/auth/callback'
      if (callback) {
        res.setHeader('Referrer-Policy', 'no-referrer')
        const code = new URLSearchParams(route?.split('?')[1]).get('code')
        if (!ready || !code || code.length > 2048) return redirect('/login?error=google')
        const {data,error} = await session(req,res).auth.exchangeCodeForSession(code)
        return redirect(!error && data.session ? '/workspace' : '/login?error=google')
      }
      const reading=req.method==='GET' && route==='/api/workspace'
      if(!reading){
        if(req.method!=='POST'||!['/api/access','/api/login','/api/logout','/api/save','/api/social'].includes(route||'')) return json(404,{error:'Unknown route'})
        if(req.headers.origin!==origin) return json(403,{error:'Invalid origin'})
        if(req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded') return json(415,{error:'Expected form'})
      }
      if(!ready) return json(503,{error:'Sign-in unavailable'})
      const db=session(req,res)
      let body=''
      for await(const chunk of req){
        body+=chunk
        if(body.length>8192) return json(413,{error:'Form too large'})
      }
      const form=new URLSearchParams(body)
      const value=(key:string)=>form.get(key)?.trim()||''
      if(route==='/api/access'){
        const result = await emailAccess(db.auth, form)
        return json(result.status, {step:result.step})
      }
      if(route==='/api/login'){
        try {
          return redirect(await authenticate(db.auth,form))
        } catch {
          return redirect('/login?error=unavailable')
        }
      }
      if(route==='/api/logout'){
        const {error}=await db.auth.signOut({scope:value('scope')==='global'?'global':'local'})
        return error?json(502,{error:'Sign-out failed. Retry.'}):redirect('/login')
      }
      const {data:{user}}=await db.auth.getUser()
      if(!user) return (reading||route==='/api/social')?json(401,{error:'Sign in required'}):redirect('/login')
      const {data:workspace,error}=await db.from('workspaces').select('id,name').eq('owner_id',user.id).maybeSingle()
      if(error) return json(502,{error:'Workspace unavailable'})
      if(route==='/api/social'){
        if(!workspace) return json(403,{error:'Workspace required'})
        try {
          return json(200,await socialAccounts(workspace.id,form))
        } catch {
          return json(502,{error:'Unable to update social accounts'})
        }
      }
      if(reading){
        const drafts=workspace?await db.from('drafts').select('id,headline,offer')
          .eq('workspace_id',workspace.id).order('created_at',{ascending:false}).limit(20):null
        if(drafts?.error) return json(502,{error:'Drafts unavailable'})
        return json(200,{email:user.email,businessName:typeof user.user_metadata?.business_name==='string'?user.user_metadata.business_name.slice(0,80):'',workspace,drafts:drafts?.data||[]})
      }
      const name=value('name'),headline=value('headline'),offer=value('offer')
      if(workspace?(!headline||!offer||headline.length>120||offer.length>160):(!name||name.length>80))
        return redirect('/workspace?error=1')
      const result=workspace
        ?await db.from('drafts').insert({workspace_id:workspace.id,headline,offer})
        :await db.from('workspaces').insert({name})
      redirect(result.error?'/workspace?error=1':'/workspace')
    }catch{
      json(500,{error:'Service unavailable'})
    }
  })
}
