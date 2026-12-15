import {check,round,hours,zone,shift,active,fresh,record,track,norm,id,validate,csv} from './engine.mjs'
import * as cloud from './cloud.mjs'
const $=q=>document.querySelector(q),main=$('main'),modal=$('dialog'),now=Date.now
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,label,c='')=>'<button type="button" class="'+c+'" data-act="'+a+'">'+label+'</button>'
const options=(xs,v)=>xs.map(x=>'<option '+(x==v?'selected':'')+'>'+esc(x)+'</option>').join('')
const sum=(xs,k='n')=>xs.reduce((n,x)=>n+x[k],0)
const duration=m=>[Math.floor(m/3600000),Math.floor(m/60000)%60,Math.floor(m/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
let db,s,z,date,page=0,weekly=false,query='',warning='',busy=false,error='',retry=0,schedule,toast,registration,copyText
const tasks=()=>[...s.tasks].sort((a,b)=>b.favorite-a.favorite||(a.favorite?a.order-b.order:b.last-a.last)||a.order-b.order)
const task=k=>s.tasks.find(x=>x.id===k),entry=k=>s.entries.find(x=>x.id===k)
function notify(msg){clearTimeout(toast);$('output').textContent=msg;toast=setTimeout(()=>$('output').textContent='',4000)}
const channel=new BroadcastChannel('tenth-v1')
channel.onmessage=()=>read()
function transaction(change,queue=true,safety=false){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),r=store.get('current')
  let next,problem
  r.onsuccess=()=>{
   try{
    next=r.result||fresh()
    if(change){
     if(safety){check(next.revision===s.revision,'Records changed. Try again.');store.put(next,'previous')}
     const before=queue?structuredClone(next):null
     next=change(next)||next
     next.revision=(r.result?.revision||0)+1
     if(queue){
      for(const type of ['tasks','entries','prefs']){
       const list=type==='prefs'?[next.prefs]:next[type]
       const old=type==='prefs'?[before.prefs]:before[type]
       list.forEach((x,i)=>{
        if(JSON.stringify(x)!==JSON.stringify(old[i]))next.queue.push({id:id(),type,key:x.id||'preferences',operation:x.deleted?'delete':'upsert',version:next.revision,time:now(),tries:0})
       })
      }
     }
    }
    if(change||!r.result)store.put(next,'current')
   }catch(e){problem=e;tx.abort()}
  }
  tx.onabort=()=>reject(problem||Error('Storage failed. Check available space.'))
  tx.oncomplete=()=>{
   s=next;z=zone(s.prefs.zone);date??=z.day(now())
   if(change)channel.postMessage('refresh')
   render()
   if(change&&queue&&s.queue.length)later()
   resolve()
  }
 })
}
const read=()=>transaction(null)
const open=indexedDB.open('tenth-time-logger',1)
open.onupgradeneeded=()=>open.result.createObjectStore('state')
open.onerror=()=>main.textContent='Storage unavailable. Allow site data and reopen Tenth.'
open.onsuccess=()=>{db=open.result;read().catch(e=>main.textContent=e.message);navigator.storage?.persist?.().catch(()=>{})}
function time(t){
 const [h,m]=z.local(t).slice(11,16).split(':')
 return s.prefs.clock===24?h+':'+m:(+h%12||12)+':'+m+(+h>=12?' PM':' AM')
}
function status(){
 const label=!navigator.onLine?'Offline':busy?'Syncing':error?'Sync error':!s.sheet?'Local only':!cloud.authorized()?'Sign-in required':s.queue.length?'Changes pending':'Synced'
 $('#status').textContent=label
 return label
}
const paths=['M12 3a9 9 0 1 0 .01 0 M12 7v5l4 2','M4 5h16v15H4z M8 3v4m8-4v4M4 10h16M8 15h8','M3 6l2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M3 20h18','M3 7h5m5 0h8M3 17h9m5 0h4M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0']
function render(){
 document.documentElement.className=s.prefs.theme
 status()
 $('nav').innerHTML=['Today','Time Card','Tasks','Settings'].map((x,i)=>'<button data-act="tab:'+i+'" '+(page===i?'aria-current="page"':'')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="'+paths[i]+'"/></svg>'+x+'</button>').join('')
 if(page===3){main.innerHTML=settings();return}
 if(page===2){main.innerHTML='<h1>Tasks</h1>'+btn('task','＋ New task','primary')+search();cards();return}
 const t=now(),d=z.day(t),a=active(s),day=page?date:d
 const dates=page&&weekly?Array.from({length:7},(_,i)=>shift(day,i-(new Date(day).getUTCDay()-s.prefs.week+7)%7)):[day]
 const rows=s.entries.filter(e=>!e.deleted&&z.day(e.start)<=dates.at(-1)&&z.day(e.end??t)>=dates[0]).sort((a,b)=>b.start-a.start).flatMap(e=>z.split(e,t)).filter(x=>dates.includes(x.d))
 const n=sum(rows),ms=sum(rows,'ms'),done=sum(rows.filter(x=>x.e.end!==null)),target=s.prefs.target
 const hero='<section class="hero"><div class="tag">'+(dates.length>1?'Week':page?'Day':'Today')+(rows.some(x=>x.e.end===null)?' · projected':' · hours')+'</div><b>'+hours(n)+'</b><small>'+duration(ms)+' actual · '+hours(done)+' completed</small>'+(target&&dates.length===1?'<progress aria-label="Daily hours" value="'+n+'" max="'+target+'"></progress><small>'+hours(target)+' h target</small>':'')+'</section>'
 const log='<div class="row"><h2>Activity</h2>'+btn('edit','＋ Manual entry','fit')+'</div>'+(rows.map(({e,n,ms})=>btn('edit:'+e.id,'<span>'+esc(task(e.task).name)+'<small>'+time(e.start)+' – '+(e.end===null?'Active':time(e.end))+' · '+duration(ms)+'</small></span><b>'+hours(n)+'</b>','entry row')).join('')||'<small>No entries for this day.</small>')
 if(!page){
 const forgotten=a&&(a.start>t||t-a.start>=43200000||z.day(a.start)!==d)&&warning!==a.id
 main.innerHTML='<h1>'+new Date(day).toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'short',day:'numeric'})+'</h1>'+hero+
 (a?'<section class="live">'+(forgotten?'<p class="danger">Check your timer. Its date or duration looks unusual.</p><div class="row">'+btn('continue','Continue')+btn('edit:'+a.id,'Fix times')+'</div>':'')+'<div class="tag">● Tracking</div><b>'+esc(task(a.task).name)+'</b><div class="row"><span class="timer">'+duration(Math.max(0,t-a.start))+'</span>'+btn('stop','■ Stop','fit danger')+'</div><small>Since '+time(a.start)+' · '+hours(round(a.start,Math.max(t,a.start)))+' h this session</small></section>':'<section><b>Timer stopped</b><small>Select or create a task to start tracking.</small></section>')+'<h2>Quick select</h2>'+search()+log
 cards(rows);return
 }
 const title=dates.length===1?day:dates[0]+' – '+dates[6]
 const data=tasks().map(x=>[x.name,rows.filter(r=>r.e.task===x.id)]).filter(([,rs])=>rs.length&&(sum(rs)||s.prefs.zero))
 copyText=[title,...data.map(([name,rs])=>name+': '+hours(sum(rs))),'Total: '+hours(n)].join('\n')
 const weeklyTable='<section class="scroll"><table><tr><th>Task</th>'+dates.map(d=>'<th>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(d).getUTCDay()]+'</th>').join('')+'<th>Total</th></tr>'+[...data,['Total',rows]].map(([name,rs])=>'<tr><th>'+esc(name)+'</th>'+dates.map(d=>'<td>'+hours(sum(rs.filter(r=>r.d===d)))+'</td>').join('')+'<th>'+hours(sum(rs))+'</th></tr>').join('')+'</table></section>'
 main.innerHTML='<h1>Time Card</h1><div class="row">'+btn('prev','‹','fit')+'<input type="date" aria-label="Report date" id="date" value="'+day+'">'+btn('next','›','fit')+'</div><div class="grid">'+btn('today','Today')+btn('week',weekly?'Daily view':'Weekly view')+'</div>'+(weekly?title:'')+hero+(weekly?weeklyTable:'<section>'+[...data,['Total',rows]].map(([name,rs])=>'<div class="row line"><span>'+esc(name)+'</span><b class="amount">'+hours(sum(rs))+'</b></div>').join('')+'<p>Rounding difference '+(n*360000>=ms?'+':'−')+duration(Math.abs(n*360000-ms))+'</p>'+btn('copy','Copy time card','primary')+'</section>'+log)
}
function search(){return '<input type="search" id="search" maxlength="150" placeholder="Search or create a task…" aria-label="Search or create task" value="'+esc(query)+'"><div id="cards"></div>'}
function cards(rows){
 const q=norm(query),all=tasks(),a=active(s)
 rows??=s.entries.filter(e=>!e.deleted&&z.day(e.end??now())>=z.day(now())).flatMap(e=>z.split(e,now())).filter(r=>r.d===z.day(now()))
 $('#cards').innerHTML=(q&&!all.some(x=>norm(x.name)===q)?btn('new',(page?'Create ':'Create & start ')+esc(query),'primary entry'):'')+'<div class="grid">'+all.filter(x=>(page||q||!x.archived)&&norm(x.name).includes(q)).map(x=>{
 const live=x.id===a?.task
 return btn((page||x.archived?'task:':'start:')+x.id,(x.favorite?'★ ':'')+esc(x.name)+'<small>'+(x.archived?'Archived · edit':(live?'● Active · ':'')+hours(sum(rows.filter(r=>r.e.task===x.id)))+' h')+'</small>','tile '+x.color+(live?' live':''))
 }).join('')+'</div>'
}
document.oninput=e=>{if(e.target.id==='search'){query=e.target.value;cards()}}
document.onchange=async e=>{
 if(e.target.id==='date'&&e.target.value){date=e.target.value;render()}
 if(e.target.id==='file'&&e.target.files.length)try{await replace(JSON.parse(await e.target.files[0].text()))}catch{alert('Cannot import. Check backup format and records.')}
}
function show(title,body,submit){
 modal.innerHTML='<form><h1 id="title">'+title+'</h1>'+body+'<div class="grid">'+btn('cancel','Cancel')+'<button class="primary">Save</button></div></form>'
 modal.showModal()
 $('form').onsubmit=async e=>{e.preventDefault();try{await submit(Object.fromEntries(new FormData(e.target)));modal.close()}catch(e){alert(e.message)}}
}
function make(name){
 return {id:id(),name:name.trim(),favorite:false,order:s.tasks.length,color:'Gray',archived:false,last:0,created:now(),updated:now()}
}
function saveTask(x,start=false){
 check(norm(x.name)&&!s.tasks.some(y=>y.id!==x.id&&norm(y.name)===norm(x.name)),'Choose a unique task name.')
 check(!x.archived||active(s)?.task!==x.id,'Stop the timer before archiving.')
 query=''
 return transaction(d=>{
 const i=d.tasks.findIndex(t=>t.id===x.id)
 d.tasks[i<0?d.tasks.length:i]=x
 validate(d)
 if(start)track(d,x.id,now())
 })
}
function editTask(k){
 const x=task(k)||make(query)
 show('Task','<label>Name<input name="name" maxlength="150" required value="'+esc(x.name)+'"></label><label>Color<select name="color">'+options(['Gray','Blue','Green','Amber','Purple'],x.color)+'</select></label><label>Favorite<select name="fav">'+options(['Yes','No'],x.favorite?'Yes':'No')+'</select></label><label>Position among favorites<input type="number" min="1" name="pos" value="'+(tasks().filter(y=>y.favorite).findIndex(y=>y.id===x.id)+1||s.tasks.length+1)+'"></label><label>Visibility<select name="archive">'+options(['Available','Archived'],x.archived?'Archived':'Available')+'</select></label>',async f=>{
 const y={...x,name:f.name.trim(),color:f.color,favorite:f.fav==='Yes',archived:f.archive==='Archived',updated:now()}
 await saveTask(y)
 if(y.favorite)await transaction(d=>{
 const list=d.tasks.filter(t=>t.favorite&&t.id!==y.id).sort((a,b)=>a.order-b.order)
 list.splice(+f.pos-1,0,d.tasks.find(t=>t.id===y.id))
 list.forEach((t,i)=>{t.order=i;t.updated=now()})
 })
 })
}
function edit(k){
 if(!s.tasks.length){notify('Create a task first');editTask();return}
 const x=entry(k),day=page?date:z.day(now())
 const field=(name,v,req)=>'<label>'+name+'<input type="datetime-local" step="1" name="'+name+'" value="'+v+'" '+req+'></label>'
 show(k?'Edit entry':'Manual entry','<label>Task<select name="task">'+tasks().map(t=>'<option value="'+t.id+'" '+(x?.task===t.id?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select></label><small>'+esc(s.prefs.zone)+'</small>'+field('Start',x?z.local(x.start):day+'T09:00','required')+field('End',x?x.end===null?'':z.local(x.end):day+'T09:30',x?.end===null?'':'required')+(x?.end===null?'<small>Leave end blank to keep tracking.</small>':'')+'<label>Notes<textarea name="notes" maxlength="10000">'+esc(x?.notes||'')+'</textarea></label>'+(k?btn('delete:'+k,'Delete entry','danger'):''),async f=>{
 const exact=(str,t)=>t!=null&&z.local(t)===(str.length===16?str+':00':str)?t:z.parse(str)
 const start=exact(f.Start,x?.start),end=f.End?exact(f.End,x?.end):null
 check(end===null?start<=now():end>start,'Check start and end times.')
 if(s.entries.some(e=>!e.deleted&&e.id!==k&&e.start<(end??Infinity)&&(e.end??Infinity)>start)&&!confirm('This overlaps another entry. Save both?'))return Promise.reject(Error('Adjust times before saving.'))
 await transaction(d=>{
 const e=k?d.entries.find(e=>e.id===k):{id:id(),created:now(),deleted:false}
 check(!e.deleted&&(!k||e.updated===x.updated),'Entry changed. Reopen it.')
 record(Object.assign(e,{task:f.task,start,end,notes:f.notes}),now())
 if(!k)d.entries.push(e)
 validate(d)
 })
 })
}
function settings(){
 const p=s.prefs
 return '<h1>Settings</h1><h2>Appearance & time card</h2><section><small>'+p.theme+' · '+p.clock+' h · '+esc(p.zone)+'</small><p>'+(p.target?hours(p.target)+' h daily target':'No target')+'</p>'+btn('prefs','Edit preferences')+'</section><h2>Google Sheets</h2><section class="stack"><b>'+status()+'</b><small>'+s.queue.length+' changes pending · Last sync '+(s.synced?new Date(s.synced).toLocaleString():'never')+'</small><small class="danger">'+esc(error)+'</small>'+btn('connect',s.sheet?'Sign in again':'Connect Google Sheets')+(s.sheet?'<a target="_blank" rel="noreferrer" href="https://docs.google.com/spreadsheets/d/'+s.sheet+'/edit">Open spreadsheet ↗</a>'+btn('sync','Sync now')+btn('restore','Restore from Sheets')+btn('disconnect','Disconnect'):'')+'</section><h2>Data</h2><section class="stack">'+btn('json','Export JSON backup')+btn('import','Import backup')+'<input hidden id="file" type="file" accept=".json" aria-label="Import JSON">'+btn('previous','Recover pre-restore backup')+btn('details','Entry CSV')+btn('summary','Time card CSV')+btn('clear','Clear local data','danger')+'</section><h2>About · Tenth 1.0.1</h2><section>'+(!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone?'<b>Install on iPhone</b><p>Open in Safari → Share → Add to Home Screen → Add. Launch the icon online once before using it offline.</p>':'')+'<p>Local records are unencrypted. Protect your phone and keep private backups. Browser storage may be cleared. Other sites on this same GitHub Pages origin can access shared browser storage.</p><p>Only log information your employer permits on a personal device and, if connected, Google. Use one device. Sheets is an app-managed backup. Sync replaces its contents.</p><a href="https://github.com/jdmontague0415/tenth-time-logger" rel="noreferrer" target="_blank">GitHub project ↗</a></section>'
}
function preferences(){
 const p=s.prefs,days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 const select=(title,key,xs,v)=>'<label>'+title+'<select name="'+key+'">'+options(xs,v)+'</select></label>'
 show('Preferences',select('Appearance','theme',['System','Light','Dark'],p.theme)+'<label>Daily hours (0 disables target)<input required name="target" type="number" min="0" max="24" step=".1" value="'+hours(p.target)+'"></label>'+select('First day','week',days,days[p.week])+select('Time zone','zone',[...new Set([p.zone,'UTC',...Intl.supportedValuesOf('timeZone')])],p.zone)+select('Zero-hour tasks','zero',['Show','Hide'],p.zero?'Show':'Hide')+select('Time format','clock',[12,24],p.clock),f=>transaction(d=>{
 d.prefs={theme:f.theme,zone:f.zone,target:Math.round(f.target*10),clock:+f.clock,week:days.indexOf(f.week),zero:f.zero==='Show'}
 validate(d)
 }))
}
function download(name,body){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:name.endsWith('json')?'application/json':'text/csv;charset=utf-8'}));a.download='Tenth-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function backup(){const {tasks,entries,prefs,schema}=s;download(now()+'.json',JSON.stringify({schema,tasks,entries,prefs}))}
async function replace(data,link=null){
 check(!busy,'Wait for sync to finish')
 const {tasks,entries,prefs}=validate(data)
 const days=entries.filter(e=>!e.deleted).map(e=>zone(prefs.zone).day(e.start)).sort()
 if(!confirm('Restore '+tasks.length+' tasks and '+entries.length+' records ('+(days.length?days[0]+' to '+days.at(-1):'empty')+')? Replaces '+s.tasks.length+' tasks and '+s.entries.length+' records. A local recovery copy will be saved.'))return
 backup()
 if(!link)cloud.logout()
 await transaction(()=>({...fresh(),tasks,entries,prefs,...link}),false,true)
 error='';render()
}
function later(delay=4000){
 clearTimeout(schedule)
 if(s.sheet&&cloud.authorized()&&navigator.onLine)schedule=setTimeout(sync,delay)
}
async function sync(){
 if(busy||!s.sheet)return
 if(!cloud.authorized()||!navigator.onLine){status();return}
 busy=true;error='';status()
 const snapshot=s,t=now(),ids=new Set(s.queue.map(o=>o.id))
 try{
 await cloud.upload(snapshot,t)
 await transaction(d=>{if(d.sheet===snapshot.sheet){d.synced=t;d.queue=d.queue.filter(x=>!ids.has(x.id))}},false)
 retry=0
 if(s.queue.length)later()
 }catch(e){
 error='Backup failed. Check access and reconnect. Local records retained.'
 await transaction(d=>{for(const o of d.queue)if(ids.has(o.id))o.tries++},false)
 later(Math.min(300000,5000*2**retry++))
 }finally{busy=false;status();if(page===3)render()}
}
async function connect(){
 await cloud.loadGoogle()
 show('Google Sheets','<label>Web OAuth client ID<input required name="client" value="'+esc(s.client||'912440308751-003i4aueel51ll0e0elr6o0t0ia4140k.apps.googleusercontent.com')+'" placeholder="…apps.googleusercontent.com"></label><small>The client ID is prefilled. Tap Save to sign in.</small>'+(s.sheet?'':'<label>Existing Tenth sheet ID for restore (optional)<input name="sheet"></label><small>Leave blank to create a private backup.</small>'),async f=>{
 check(/^[\w-]+\.apps\.googleusercontent\.com$/.test(f.client),'Enter your web client ID')
 await cloud.login(f.client)
 if(s.sheet&&!confirm('Sync this device to Sheets now? Cancel to sign in without uploading, then choose Restore from Sheets.')){clearTimeout(schedule);render();return} else if(f.sheet)return replace(await cloud.restore(f.sheet.trim()),{sheet:f.sheet.trim(),client:f.client})
 const sheet=s.sheet||await cloud.create()
 await transaction(d=>{d.sheet=sheet;d.client=f.client},false)
 await sync()
 })
}
document.onclick=async ev=>{
 const b=ev.target.closest('[data-act]')
 if(!b||!s)return
 const [action,k]=b.dataset.act.split(':'),t=now()
 try{
 switch(action){
 case 'tab':page=+k;query='';date=z.day(t);weekly=false;scrollTo(0,0);break
 case 'new':return await saveTask(make(query),!page)
 case 'start':case 'stop':query='';return await transaction(d=>track(d,k||null,t))
 case 'continue':warning=active(s).id;break
 case 'task':return editTask(k)
 case 'edit':return edit(k)
 case 'cancel':return modal.close()
 case 'delete':
 if(confirm('Delete this entry?')){
 await transaction(d=>{const e=d.entries.find(x=>x.id===k);e.deleted=true;e.updated=t})
 modal.close()
 }return
 case 'today':date=z.day(t);break
 case 'prev':case 'next':date=shift(date,(action==='prev'?-1:1)*(weekly?7:1));break
 case 'week':weekly=!weekly;break
 case 'copy':await navigator.clipboard.writeText(copyText);return notify('Time card copied')
 case 'prefs':return preferences()
 case 'json':return backup()
 case 'details':case 'summary':return download(action+'.csv',csv(cloud.tables(s,t)[action==='details'?1:2]))
 case 'import':$('#file').value='';return $('#file').click()
 case 'previous':{
 const r=db.transaction('state').objectStore('state').get('previous')
 r.onsuccess=()=>r.result?replace(r.result).catch(e=>alert(e.message)):notify('No recovery copy')
 return}
 case 'clear':
 check(!busy,'Wait for sync to finish')
 if(confirm('Erase local tasks, timers, preferences and recovery copies? '+s.queue.length+' changes pending. Google Sheets will remain.')&&confirm('Confirm erasing this device’s records.')){
 cloud.logout();error=''
 await transaction(()=>fresh(),false)
 db.transaction('state','readwrite').objectStore('state').delete('previous')
 }return
 case 'connect':check(!busy);return await connect()
 case 'sync':if(!cloud.authorized())return await connect();return await sync()
 case 'restore':
 check(cloud.authorized(),'Sign in before restoring')
 clearTimeout(schedule)
 return await replace(await cloud.restore(s.sheet),{client:s.client,sheet:s.sheet})
 case 'disconnect':
 check(!busy,'Wait for sync to finish')
 cloud.logout();error=''
 return await transaction(d=>{delete d.client;delete d.sheet;delete d.synced},false)
 case 'update':registration.waiting?.postMessage('apply');return
 }
 render()
 }catch(e){alert(e.message)}
}
window.ononline=()=>{if(s){status();sync()}}
window.onoffline=()=>{if(s)status()}
document.onvisibilitychange=()=>{if(!document.hidden&&db&&!modal.open)read().then(()=>{if(s.queue.length&&!error)later()})}
let lastDay
setInterval(()=>{
 if(!s||document.hidden||modal.open)return
 const day=z.day(now())
 if(page===1&&active(s)&&document.activeElement!==$("#date")&&Math.floor(now()/1000)%6===0)render()
 if(!page&&document.activeElement!==$('#search')&&(active(s)||day!==lastDay)){
 const old=$('main .timer')
 if(old&&active(s)&&Math.floor(now()/1000)%6!==0 && Math.floor(Math.max(0,now()-active(s).start)/1000)%180!==0&&lastDay===day)old.textContent=duration(Math.max(0,now()-active(s).start))
 else render()
 lastDay=day
 }
 status()
},1000)
if('serviceWorker' in navigator){
 const controlled=!!navigator.serviceWorker.controller
 navigator.serviceWorker.oncontrollerchange=()=>{if(controlled)location.reload()}
 navigator.serviceWorker.register('./sw.js').then(r=>{
 registration=r
 const checkUpdate=()=>{if(r.waiting&&navigator.serviceWorker.controller)$('aside').hidden=false}
 checkUpdate()
 const watch=()=>{if(r.installing)r.installing.onstatechange=checkUpdate}
 watch();r.onupdatefound=watch
 }).catch(()=>notify('Offline setup failed. Reopen online.'))
}
