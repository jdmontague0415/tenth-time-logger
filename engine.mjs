export const id=()=>crypto.randomUUID(), norm=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
export function check(ok,msg='Invalid backup or record'){if(!ok)throw Error(msg)}
export function round(a,b){check(b>=a,'End precedes start. Check the device clock.');return Math.round((b-a)/360000)}
export const hours=n=>(n/10).toFixed(1), shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
export function zone(timeZone){
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
 const local=t=>fmt.format(t).replace(' ','T'), day=t=>local(t).slice(0,10)
 function parse(s){
  const target=Date.parse(s+'Z')
  check(Number.isFinite(target),'Check date and time')
  let t=target
  for(let i=0;i<4;i++) t+=target-Date.parse(local(t)+'Z')
  check(local(t).startsWith(s),'This time does not exist in the selected zone')
  return t
 }
 // Find the first millisecond of the next local date, including DST transitions.
 function split(e,now){
  const a=e.start,b=e.end??Math.max(now,a), total=round(a,b), rows=[]
  let t=a,prev=0
  do{
   const d=day(t)
   let end=b
   if(day(b)!==d){
    let lo=t,hi=Math.min(b,t+36*3600000)
    while(hi-lo>1){const m=Math.floor((hi+lo)/2);if(day(m)===d)lo=m;else hi=m}
    end=hi
   }
   const cumulative=end===b?total:Math.round(total*((end-a)/(b-a)))
   rows.push({d,e,ms:end-t,n:cumulative-prev})
   t=end;prev=cumulative
  }while(t<b)
  return rows
 }
 return {day,local,parse,split}
}
export const fresh=()=>({schema:1,backup:id(),tasks:[],entries:[],prefs:{zone:Intl.DateTimeFormat().resolvedOptions().timeZone,theme:'System',target:80,week:1,zero:false,clock:12},queue:[],revision:0})
export const active=s=>s.entries.find(e=>!e.deleted&&e.end===null)
export function record(e,t){
 e.updated=t;e.duration=e.end===null?null:e.end-e.start;e.tenths=e.end===null?null:round(e.start,e.end);return e
}
export function track(s,key,t){
 const old=active(s)
 if(old?.task===key)return
 if(old){round(old.start,t);old.end=t;record(old,t)}
 if(key){
  const task=s.tasks.find(x=>x.id===key)
  check(task&&!task.archived,'Select an available task')
  task.last=task.updated=t
  s.entries.push(record({id:id(),task:key,start:t,end:null,notes:'',created:t,deleted:false},t))
 }
}
export function validate(s){
 const ids=new Set(),names=new Set(),tasks=new Set(),stamp=t=>Number.isSafeInteger(t)&&t>=0&&t<4102444800000
 check(s.schema===1&&Array.isArray(s.tasks)&&Array.isArray(s.entries))
 const p=s.prefs
 check(typeof p.zone==='string'&&['System','Light','Dark'].includes(p.theme)&&[12,24].includes(p.clock)&&Number.isInteger(p.target)&&p.target>=0&&p.target<=240&&typeof p.zero==='boolean'&&[0,1,2,3,4,5,6].includes(p.week))
 zone(p.zone)
 for(const x of [...s.tasks,...s.entries]){
  check(typeof x.id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x.id)&&!ids.has(x.id)&&stamp(x.created)&&stamp(x.updated))
  ids.add(x.id)
 }
 for(const x of s.tasks){
  check(typeof x.name==='string'&&x.name.length<=150&&norm(x.name)&&!names.has(norm(x.name))&&typeof x.favorite==='boolean'&&typeof x.archived==='boolean'&&Number.isInteger(x.order)&&stamp(x.last)&&['Blue','Green','Amber','Purple','Gray'].includes(x.color))
  names.add(norm(x.name));tasks.add(x.id)
 }
 let running=0
 for(const e of s.entries){
  check(tasks.has(e.task)&&typeof e.notes==='string'&&typeof e.deleted==='boolean'&&stamp(e.start)&&(e.end===null||stamp(e.end)&&e.end>=e.start))
  if(!e.deleted&&e.end===null)running++
  record(e,e.updated)
 }
 check(running<=1)
 return s
}
export function csv(rows){
 return rows.map(row=>row.map(v=>'"'+(typeof v==='string'&&/^(?:\s*[=+@-]|[\t\r\n])/.test(v)?"'":'')+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
}
