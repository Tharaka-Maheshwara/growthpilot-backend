import {createServerClient,parseCookieHeader,serializeCookieHeader} from '@supabase/ssr'
import type {IncomingMessage,ServerResponse} from 'node:http'

export const origin = process.env.APP_ORIGIN || 'http://127.0.0.1:3220'
export const ready = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY)

export function session(req:IncomingMessage,res:ServerResponse) {
  const headers:string[] = []
  // A recovery code exchange and password update share one request.
  const jar = new Map(parseCookieHeader(req.headers.cookie || '').map(c=>[c.name,c.value ?? '']))
  return createServerClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{
    cookies:{
      getAll:()=>Array.from(jar, ([name,value])=>({name,value})),
      setAll(items){
        for(const {name,value,options} of items){
          if(value) jar.set(name,value)
          else jar.delete(name)
          headers.push(serializeCookieHeader(name,value,{
            ...options,httpOnly:true,sameSite:'lax',secure:origin.startsWith('https:')
          }))
        }
        res.setHeader('Set-Cookie',headers)
      }
    }
  })
}
