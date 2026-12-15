import {zone,validate,check} from './engine.mjs'
const tabs=['Tasks','Time Entries','Daily Summary','Metadata']
export function tables(s,now){
 const z=zone(s.prefs.zone),summary=new Map(),names=new Map(s.tasks.map(x=>[x.id,x.name]))
 const tasks=[['Task ID','Name','Color','Favorite','Sort Order','Archived','Created At','Updated At','Last Used At']]
 const entries=[['Entry ID','Task ID','Task Name','Start Timestamp','End Timestamp','Start Local','End Local','Actual Minutes','Rounded Tenths','Rounded Hours','Notes','Updated At','Deleted','Created At']]
 for(const x of s.tasks)tasks.push([x.id,x.name,x.color,x.favorite,x.order,x.archived,x.created,x.updated,x.last])
 for(const e of s.entries){
  entries.push([e.id,e.task,names.get(e.task),e.start,e.end,z.local(e.start),e.end===null?'':z.local(e.end),e.duration===null?'':e.duration/60000,e.tenths,e.tenths===null?'':e.tenths/10,e.notes,e.updated,e.deleted,e.created])
  if(!e.deleted&&e.end!==null)for(const {d,n,ms} of z.split(e,now)){
   const key=d+e.task,r=summary.get(key)||[d,e.task,names.get(e.task),0,0]
   r[3]+=ms;r[4]+=n;summary.set(key,r)
  }
 }
 return [tasks,entries,[['Date','Task ID','Task Name','Actual Minutes','Rounded Hours'],...[...summary.values()].sort().map(([d,k,name,m,n])=>[d,k,name,m/60000,n/10])],
 [['Schema',1],['Sync',now],['Version','1.0.1'],['Timezone',s.prefs.zone],['Backup',s.backup],['Preferences',JSON.stringify(s.prefs)],['Counts',s.tasks.length,s.entries.length]]]
}
export function decode([a,b,,m]){
 check(m[0][1]===1&&m[6][1]===a.length-1&&m[6][2]===b.length-1)
 const tasks=a.slice(1).map(([id,name,color,favorite,order,archived,created,updated,last])=>({id,name,color,favorite,order,archived,created,updated,last}))
 const entries=b.slice(1).map(([id,task,,start,end,,,,,,notes,updated,deleted,created])=>({id,task,start,end:end===''?null:end,notes:notes??'',updated,deleted,created}))
 return validate({schema:1,tasks,entries,prefs:JSON.parse(m[5][1])})
}
let token,expiry
export const authorized=()=>Boolean(token&&Date.now()<expiry),logout=()=>{token=null}
export function loadGoogle(){
 if(window.google?.accounts)return Promise.resolve()
 return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=()=>reject(Error('Google unavailable. Check connection.'));document.head.append(script)})
}
export function login(client_id){
 return new Promise((resolve,reject)=>{
 const fail=()=>reject(Error('Sign-in incomplete. Check client ID and allowed origin.'))
 google.accounts.oauth2.initTokenClient({client_id,scope:'https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,error_callback:fail,callback:r=>{
 if(!r.access_token)return fail()
 token=r.access_token;expiry=Date.now()+(r.expires_in-60)*1000;resolve()
 }}).requestAccessToken()
 })
}
const base='https://sheets.googleapis.com/v4/spreadsheets'
async function api(url,body){
 check(authorized(),'Sign in again')
 const r=await fetch(url,{cache:'no-store',method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===401)logout()
 check(r.ok,'Check Google permissions and connection ('+r.status+')')
 return r.json()
}
export async function create(){
 return (await api(base,{properties:{title:'Tenth Time Log'},sheets:tabs.map(title=>({properties:{title}}))})).spreadsheetId
}
async function inspect(k){
 check(/^[\w-]+$/.test(k))
 const f=await api('https://www.googleapis.com/drive/v3/files/'+k+'?fields=ownedByMe,shared,trashed')
 check(f.ownedByMe&&!f.shared&&!f.trashed,'Use an unshared sheet you own')
}
export async function restore(k){
 await inspect(k)
 return decode((await api(base+'/'+k+'/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&'+tabs.map(t=>'ranges='+encodeURIComponent("'"+t+"'")).join('&'))).valueRanges.map(r=>r.values))
}
export async function upload(s,now){
 const k=s.sheet
 await inspect(k)
 const url=base+'/'+k
 const info=await api(url+'?fields=sheets(properties)')
 const requests=[]
 tables(s,now).forEach((rows,i)=>{
  const {sheetId,gridProperties}=info.sheets.find(t=>t.properties.title===tabs[i]).properties
  if(rows.length>gridProperties.rowCount)requests.push({appendDimension:{sheetId,dimension:'ROWS',length:rows.length-gridProperties.rowCount}})
  // Explicit stringValue is RAW text, never a formula. Replace each tab in one atomic batch.
  requests.push({updateCells:{range:{sheetId},fields:'userEnteredValue',rows:rows.map(row=>({values:row.map(v=>({userEnteredValue:{[typeof v==='number'?'numberValue':typeof v==='boolean'?'boolValue':'stringValue']:v??''}}))}))}})
 })
 await api(url+':batchUpdate',{requests})
}
