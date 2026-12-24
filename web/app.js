const $=s=>document.querySelector(s),main=$('main'),page=document.body.dataset.page
const paths={
 bus:'M4 17V6Q4 3 7 3H17Q20 3 20 6V17Q20 19 18 19H6Q4 19 4 17ZM4 12H20M12 3V12M7 15H8M16 15H17M7 19V21M17 19V21',
 moon:'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',
 user:'M4 21V19Q4 15 9 15H15Q20 15 20 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7',
 pin:'M12 22Q4 14 4 10A8 8 0 1 1 20 10Q20 14 12 22ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
 search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
 arrow:'M3 12H21M15 6L21 12L15 18',
 swap:'M3 8H20L16 4M21 16H4L8 20',
 calendar:'M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20',
 ticket:'M3 5H21V10Q17 12 21 14V19H3V14Q7 12 3 10ZM14 6V9M14 11V13M14 15V18'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const go=p=>location.assign('/'+p+'.html')
let timer
const q=new URLSearchParams(location.search),url=(p,v={})=>'/'+p+'.html?'+new URLSearchParams(v)
const link=(p,title,v={},cl='')=>`<a class="${cl}" href="${esc(url(p,v))}">${title}</a>`
const dateText=d=>new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})
const money=n=>'₹'+Number(n).toLocaleString('en-IN')
const hour=t=>((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)>=12?' pm':' am')
const brand='<span class="logo">'+icon('bus')+'Bus<em>Go</em></span>'
const attr=s=>esc(s).replaceAll('"','&quot;')
const empty=(title,copy)=>`<div class="card empty"><h2>${title}</h2><p>${copy}</p>${link('home','Search journeys →')}</div>`
const badge=s=>'<span class="badge" data-state="'+s+'">'+s+'</span>'
const title=(a,b,c='')=>`<div class="wrap heading"><div><div class="eyebrow">${a}</div><h1>${b}</h1></div>${c}</div>`
const pair=(a,b)=>`<div class="pair"><span>${a}</span><strong>${b}</strong></div>`
function notice(s){
 const box=$('aside');box.textContent=s;box.hidden=false
 clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,5300)
}
window.onunhandledrejection=e=>notice(e.reason.message)
async function api(action,data={}){
 const response=await fetch('/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(response.status===401)location.replace('/')
 const body=await response.json()
 if(!response.ok)throw Error(body.error||'Please retry.')
 return body
}
function poll(fn,delay=3000){
 let busy=false
 async function update(){
  if(document.hidden||busy)return
  busy=true
  try{await fn()}catch(e){notice(e.message)}finally{busy=false}
 }
 setInterval(update,delay)
 document.addEventListener('visibilitychange',update)
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function login(register=false){
 document.body.classList.add('auth')
 $('header').innerHTML='<button class="outline" id="theme"></button>';theme()
 main.innerHTML=`<div class="welcome"><section class="vista">${brand}<div><div class="eyebrow">Intercity coach travel</div>
 <h1>Your journey,<br><em>simplified.</em></h1></div><div class="caption">Chennai <span></span> Bangalore</div></section>
 <section class="entry"><form><div class="eyebrow">BusGo &nbsp; / &nbsp; Sign in & register</div>
 <h1>${register?'Create an account':'Welcome back'}</h1><p>${register?'Save your tickets and manage every journey.':'Sign in to plan your next journey.'}</p>
 <label>Email address<input id="email" autocomplete="email" type="email" placeholder="you@example.com" required maxlength="100"></label>
 <label>Password<input id="pass" type="password" required minlength="8" placeholder="At least 8 characters" autocomplete="${register?'new':'current'}-password"></label>
 <button class="primary wide">${register?'Create account':'Sign in'} ${icon('arrow')}</button>
 <div class="center">${register?'Already a member?':'New to BusGo?'} <button type="button" id="toggle">${register?'Sign in':'Create account'}</button></div>
 ${register?'':'<div class="demo"><div><strong>Demo passenger</strong><small>demo@busgo.in &nbsp; / &nbsp; BusGo123</small></div><button type="button" id="demo">Fill in ↗</button></div>'}
 </form></section></div>`
 if(!['127.0.0.1','localhost'].includes(location.hostname))$('form').insertAdjacentHTML('beforeend','<small>Public demo · Use fictional details. Guest history is session-only. Data may reset.</small>')
 $('#toggle').onclick=()=>login(!register)
 if(!register)$('#demo').onclick=()=>{$('#email').value='demo@busgo.in';$('#pass').value='BusGo123';$('.primary').focus()}
 $('form').onsubmit=async e=>{
  e.preventDefault();$('.primary').disabled=true
  try{
   const a=await api(register?'register':'login',{email:$('#email').value,password:$('#pass').value})
   sessionStorage.clear();go(a.role==='admin'?'admin':'home')
  }finally{$('.primary').disabled=false}
 }
}
let user,admin,today,routes,tomorrow
const find=id=>routes.find(r=>+r[0]===+id)
const routeName=r=>esc(r[1])+' → '+esc(r[2])
const depart=(r,d)=>Date.parse(d+'T'+r[3]+':00+05:30')
const duration=r=>Math.floor(r[7]/60)+'h '+(r[7]%60?r[7]%60+'m':'')
const state=t=>t[5]==='0'?'Cancelled':Date.now()>=depart(find(t[1]),t[4])+find(t[1])[7]*60000?'Completed':Date.now()>=depart(find(t[1]),t[4])?'In transit':'Upcoming'
const coach=r=>esc(r[5])+' · BG'+r[0]+' · '+(r[6]==='2'?'Double deck':'Single deck')
const pnr=id=>'BG'+String(id).padStart(7,'0')
paths.sun='M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M19 5L17.5 6.5M6.5 17.5L5 19M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12'
paths.map='M3 5L9 3L15 6L21 4V19L15 21L9 18L3 20ZM9 3V18M15 6V21'
function theme(){
 const btn=$('#theme')
 function apply(mode){
  document.documentElement.dataset.mode=mode
  const label=mode==='dark'?'Switch to light mode':'Switch to dark mode'
  btn.innerHTML=icon(mode==='dark'?'sun':'moon')
  btn.setAttribute('aria-label',label);btn.title=label
 }
 apply(localStorage.theme|| (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))
 btn.onclick=()=>apply(localStorage.theme=document.documentElement.dataset.mode==='dark'?'light':'dark')
 window.onstorage=e=>{if(e.key==='theme'&&e.newValue)apply(e.newValue)}
}
function header(){
 $('header').innerHTML=`<div class="wrap bar">${link('home',brand)}
 <nav>${[['home','Home'],['bookings','My Bookings'],...(admin?[['admin','Dispatch']]:[])].map(([p,label])=>link(p,label,{},page===p?'active':'')).join('')}<button id="browse">Routes</button><button id="tracking">Track Bus</button></nav>
 <div class="tools"><button id="theme" class="outline"></button>${link('profile',icon('user')+' Profile ﹀',{},'outline')}</div></div>
 <dialog><div class="bar"><h2>All routes</h2><button id="close" aria-label="Close routes">×</button></div><p>Daily departures · Tomorrow, ${dateText(tomorrow)}</p><div id="directory"></div></dialog>`
 theme()
 $('#close').onclick=()=>$('dialog').close()
 $('#tracking').onclick=async()=>{
  const modal=$('dialog')
  modal.querySelector('h2').textContent='Track your bus'
  modal.querySelector('p').textContent='Based on the timetable · No live GPS'
  modal.showModal()
  async function status(){
   const trips=(await api('tickets')).filter(t=>['Upcoming','In transit'].includes(state(t)))
   $('#directory').innerHTML=trips.map(t=>{
    const r=find(t[1]),minutes=Math.ceil((depart(r,t[4])-Date.now())/60000)
    return link('ticket',`<span>${routeName(r)}<small>${dateText(t[4])} · ${hour(r[3])} IST</small><small>${pnr(t[0])} · ${coach(r)}</small></span>`+badge(minutes>0?'In '+Math.floor(minutes/60)+'h '+minutes%60+'m':'In transit'),{ids:t[0]})
   }).join('')||'<p>No active journeys. Book a seat to see the scheduled departure here.</p>'
  }
  $('#directory').innerHTML='<div class="skeleton"></div>'
  await status()
  const timer=setInterval(status,60000)
  modal.addEventListener('close',()=>clearInterval(timer),{once:true})
 }
 $('#browse').onclick=async()=>{
  $('dialog h2').textContent='All routes'
  $('dialog p').textContent='Daily departures · Tomorrow, '+dateText(tomorrow)
  $('dialog').showModal()
  $('#directory').innerHTML='<div class="skeleton"></div>'
  const list=(await api('info')).routes.filter(r=>+r[8])
  $('#directory').innerHTML=list.map(r=>link('results',`<span>${routeName(r)}<small>${hour(r[3])} · ${esc(r[5])}</small></span><strong>${money(r[4])} →</strong>`,{from:r[1],to:r[2],date:tomorrow})).join('')||'<p>No active routes.</p>'
 }
}
const count=Math.min(6,Math.max(1,parseInt(q.get('count'))||1))
const addDay=date=>new Date(Date.parse(date)+86400000).toISOString().slice(0,10)
function searchBox(){
 const from=q.get('from')||'Chennai',to=q.get('to')||'Bangalore'
 return `<form class="card search" action="/results.html">
 <div class="bar searchtop"><div class="modes"><button type="button" id="one">One way</button><button type="button" id="round">Round trip</button></div>
 <button type="button" id="directoryBtn">${icon('map')} Track your bus ${icon('arrow')}</button></div>
 <label>${icon('pin')}<span>From<input autocomplete="off" id="from" name="from" list="origins" value="${attr(from)}" required></span></label>
 <button type="button" id="swap" aria-label="Swap cities">${icon('swap')}</button>
 <label>${icon('pin')}<span>To<input autocomplete="off" id="to" name="to" list="ends" value="${attr(to)}" required></span></label>
 <label>${icon('calendar')}<span>Journey date<input name="date" type="date" min="${today}" value="${attr(q.get('date')||tomorrow)}" required></span></label>
 <label>${icon('user')}<span>Passengers<select name="count">${[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(count===n?'selected':'')+'>'+n+' adult'+(n===1?'':'s')+'</option>').join('')}</select></span></label>
 <button class="primary">${icon('search')} Search Buses</button>
 <div class="returnBox" hidden><label>Return date<input type="date" name="back" required disabled></label><small>Choose and confirm each direction separately. Return options appear after your outbound ticket.</small></div>
 <datalist id="origins"></datalist><datalist id="ends"></datalist></form>`
}
function suggest(onChange=()=>{}){
 const form=$('.search'),from=$('#from'),to=$('#to'),day=form.elements.date,back=form.elements.back
 const opts=arr=>[...new Set(arr)].map(v=>'<option value="'+attr(v)+'"></option>').join('')
 const active=routes.filter(r=>+r[8])
 $('#origins').innerHTML=opts(active.map(r=>r[1]))
 function sync(){
  const list=active.filter(r=>r[1].toLowerCase()===from.value.trim().toLowerCase())
  $('#ends').innerHTML=opts((list.length?list:active).map(r=>r[2]))
  if(day.value){
   back.min=addDay(day.value)
   if(!back.value||back.value<back.min)back.value=back.min
  }
  onChange()
 }
 $('#directoryBtn').onclick=()=>$('#tracking').click()
 function mode(round){
  $('#round').setAttribute('aria-pressed',round)
  $('#one').setAttribute('aria-pressed',!round)
  $('.returnBox').hidden=back.disabled=!round
  sync()
 }
 back.value=q.get('back')||''
 $('#one').onclick=()=>mode(false);$('#round').onclick=()=>mode(true)
 form.oninput=sync
 for(const input of [from,to])input.onfocus=()=>input.select()
 $('#swap').onclick=()=>{[from.value,to.value]=[to.value,from.value];sync()}
 form.onsubmit=e=>{
  if(!back.disabled&&!active.some(r=>r[1].toLowerCase()===to.value.trim().toLowerCase()&&r[2].toLowerCase()===from.value.trim().toLowerCase())){
   e.preventDefault();notice('No return service on this route. Choose one way.')
  }
 }
 mode(!!back.value)
}
function home(){
 main.innerHTML=`<section class="hero"><div class="wrap"><div class="eyebrow">The smarter way to travel</div>
 <h1>Your journey,<br><em>simplified.</em></h1><p>Find, compare and book intercity buses.<br>A better ride is just a few clicks away.</p></div></section>
 <div class="wrap lift">${searchBox()}
 <div class="benefits"><span>✓ Five-minute seat holds</span><span>▣ Live availability</span><span>✓ Instant ticket confirmation</span></div><div class="heading"><h2 id="liveTitle">Available departures</h2><div class="row quick"><button id="today">Today</button><button id="tomorrow">Tomorrow</button></div></div>
 <div id="live" aria-live="polite"></div>
 <div class="heading"><div><div class="eyebrow">Go somewhere</div><h2>Explore routes</h2></div><button id="allroutes">All departures →</button></div>
 <div class="tiles">${routes.filter(r=>+r[8]).slice(0,3).map(r=>link('results','<h3>'+routeName(r)+'</h3><div class="bar"><small>'+duration(r)+'</small><b>'+money(r[4])+' →</b></div>',{from:r[1],to:r[2],date:tomorrow},'card tile')).join('')}</div>
 <div id="recent"></div></div>`
 $('#allroutes').onclick=()=>$('#browse').click()
 const history=JSON.parse(sessionStorage.recent||'[]')
 if(history.length)$('#recent').innerHTML='<h2>Recent searches</h2>'+history.map(h=>link('results',esc(h.from)+' → '+esc(h.to)+' · '+dateText(h.date),h,'outline')).join('')
 const form=$('.search'),day=form.elements.date
 let generation=0,timeout,prev=''
 async function refresh(v){
  const values=Object.fromEntries(new FormData(form)),{from,to,date,count}=values
  if(!from.trim()||!to.trim()||!date||date<today){
   $('#live').innerHTML='<p>Choose two cities and a current or future journey date.</p>';prev='';return
  }
  const trips=await api('search',values)
  const cards=await Promise.all(trips.map(async r=>{
   const seats=await api('seats',{route:+r[0],date})
   const past=depart(r,date)<=Date.now(),open=seats.length>=+count&&!past
   const body=`<div class="bar">${badge(past?'Departed':seats.length+' available')}<small>${duration(r)}</small></div>
   <h3>${hour(r[3])} · ${esc(r[5])}</h3><small>${routeName(r)} · ${r[6]==='2'?'Double deck':'Single deck'}</small>
   <div class="bar price"><strong>${money(count*r[4])} <small>for ${count} traveller${count==='1'?'':'s'}</small></strong>${open?'Choose seats →':past?'Closed':'Not enough seats'}</div>`
   return open?link('seats',body,{route:r[0],date,count,back:values.back||''},'card tile'):'<div class="card tile">'+body+'</div>'
  }))
  if(v!==generation)return
  const html=cards.length?'<div class="tiles">'+cards.join('')+'</div>':'<div class="card">No direct departures. <button id="alternatives">Browse available routes →</button></div>'
  if(html!==prev)$('#live').innerHTML=prev=html
  if($('#alternatives'))$('#alternatives').onclick=()=>$('#browse').click()
 }
 function change(){
  const v=++generation;clearTimeout(timeout)
  $('#today').classList.toggle('active',day.value===today);$('#tomorrow').classList.toggle('active',day.value===tomorrow)
  $('#live').innerHTML='<div class="skeleton"></div>';prev=''
  timeout=setTimeout(()=>refresh(v).catch(e=>$('#live').textContent=e.message),160)
 }
 for(const [id,d] of [['today',today],['tomorrow',tomorrow]])$('#'+id).onclick=()=>{day.value=d;form.oninput()}
 suggest(change);poll(()=>refresh(generation),5000)
}
async function results(){
 const d=q.get('date')
 const recent=Object.fromEntries(q)
 if(d>=today)sessionStorage.recent=JSON.stringify([recent,...JSON.parse(sessionStorage.recent||'[]').filter(h=>h.from!==recent.from||h.to!==recent.to)].slice(0,4))
 main.innerHTML=title('Find your ride',esc(q.get('from'))+' → '+esc(q.get('to')),link('home','Edit journey'))+`<div class="wrap">${searchBox()}
 <div class="heading filters"><h2 id="count">Finding coaches…</h2><div class="row"><select id="period" aria-label="Departure filter"><option value="">All times</option><option>Morning</option><option>Afternoon</option><option>Evening</option></select>
 <button id="compare" class="outline">Compare</button><select id="sort" aria-label="Sort"><option>Earliest first</option><option>Lowest fare</option><option>Most seats</option><option>Fastest</option></select></div></div>
 <div id="comparison" hidden></div><section id="items"><div class="skeleton"></div></section></div>`
 suggest()
 let data=[],last=''
 $('#compare').onclick=()=>{$('#comparison').hidden=!$('#comparison').hidden;draw()}
 function draw(){
  const list=data.filter(([r])=>!$('#period').value||$('#period').value===(r[3]<'12'?'Morning':r[3]<'17'?'Afternoon':'Evening'))
  list.sort(([a,n],[b,m])=>[$('#sort').selectedIndex===0?a[3].localeCompare(b[3]):0,a[4]-b[4],m-n,a[7]-b[7]][$('#sort').selectedIndex])
  $('#count').textContent=list.length+(list.length===1?' departure':' departures')
  $('#compare').disabled=list.length<2
  if(list.length<2)$('#comparison').hidden=true
  const comparing=!$('#comparison').hidden
  $('#compare').textContent=comparing?'Close comparison':'Compare'
  $('#items').hidden=comparing
  if(comparing){
   const cheapest=Math.min(...list.map(([r])=>+r[4])),quickest=Math.min(...list.map(([r])=>+r[7]))
   $('#comparison').innerHTML=list.map(([r,n])=>`<div class="card"><h2>${esc(r[5])}</h2>
   ${pair('Departure',hour(r[3]))}${pair('Travel time',duration(r))}${pair('Layout',r[6]==='2'?'Double deck':'Single deck')}
   ${pair('Available',n+' seats')}${pair('Total',money(count*r[4]))}
   ${+r[4]===cheapest?badge('Lowest fare'):''} ${+r[7]===quickest?badge('Fastest'):''}
   ${n>=count&&depart(r,d)>Date.now()?link('seats','Choose seats',{route:r[0],date:d,count,back:q.get('back')||''},'primary wide'):'<p>Unavailable</p>'}</div>`).join('')
  }
  const html=list.map(([r,n])=>{
   const past=depart(r,d)<=Date.now()
   const end=new Date(depart(r,d)+r[7]*60000+19800000).toISOString()
   return `<article class="card result"><div><div class="eyebrow">BG${r[0]} · ${r[6]==='2'?'Double deck':'Single deck'}</div><h2>${esc(r[5])}</h2><small>${dateText(d)}</small></div>
   <div class="line"><div><strong>${hour(r[3])}</strong><small>${esc(r[1])}</small></div><small>${duration(r)} →</small><div><strong>${hour(end.slice(11,16))}${end.slice(0,10)>d?' +1':''}</strong><small>${esc(r[2])}</small></div></div>
   <div><h3>${money(r[4]*count)}</h3><small>for ${count} adult${count===1?'':'s'}</small><small>${past?'Departed':n+' seats left'}</small></div>
   ${past||n<count?badge(past?'Closed':'Insufficient seats'):link('seats','Choose seats',{route:r[0],date:d,count,back:q.get('back')||''},'primary')}</article>`
  }).join('')||empty('No matching departures','Change the time filter or try another city pair.')
  if(last!==html)$('#items').innerHTML=last=html
 }
 async function refresh(){
  const trips=await api('search',{from:q.get('from'),to:q.get('to')})
  data=await Promise.all(trips.map(async r=>[r,(await api('seats',{route:+r[0],date:d})).length]))
  draw()
 }
 $('#sort').onchange=$('#period').onchange=draw
 await refresh();poll(refresh,5000)
}
async function checkout(){
 const trip={route:+q.get('route'),date:q.get('date'),count,back:q.get('back')||''},r=find(trip.route)
 if(!r||!/^\d{4}-\d\d-\d\d$/.test(trip.date)||trip.date<today)return go('home')
 const key=JSON.stringify([user,trip]),saved=JSON.parse(sessionStorage.getItem(key)||'{}')
 let selected=saved.seats||[],names=saved.names||[],busy=false,version=0,expires=0,hasHold=false
 const save=()=>sessionStorage.setItem(key,JSON.stringify({seats:selected,names}))
 const step=['seats','passengers','review'].indexOf(page)
 const previous=step===0?link('results','← Departures',{from:r[1],to:r[2],date:trip.date,count,back:trip.back}):link(step===1?'seats':'passengers','← Back',trip)
 main.innerHTML=title(coach(r),routeName(r),previous)+`
 <div class="wrap"><ol class="steps">${['Seats','Passengers','Review','Ticket'].map((s,i)=>'<li class="'+(i<=step?'active':'')+'">'+(i+1)+' · '+s+'</li>').join('')}</ol>
 <form class="split"><section class="card" id="stage"></section><section class="card summary" id="summary">
 <div class="eyebrow">Journey summary</div><h2>${dateText(trip.date)}</h2>
 ${pair('Departure',hour(r[3])+' IST')}${pair('Duration',duration(r))}
 <div id="quote" aria-live="polite"></div><small id="clock"></small>
 <button class="primary wide" disabled>${['Passenger details','Review booking','Confirm booking'][step]} ${icon('arrow')}</button>
 <small>Academic demo · No payment collected</small></section></form></div>`
 const stage=$('#stage'),next=$('.summary button')
 const mobile=document.createElement("div")
 mobile.className="mobileQuote";mobile.hidden=true
 main.append(mobile)
 const observer=new IntersectionObserver(entries=>{mobile.hidden=entries[0].isIntersecting||!selected.length})
 observer.observe($(".summary"))
 function quote(){
  mobile.hidden=!selected.length||$(".summary").getBoundingClientRect().top<innerHeight
  mobile.innerHTML="<strong>"+selected.length+" selected · "+money(selected.length*r[4])+"</strong><a href=\"#summary\">Summary ↓</a>"
  $('#quote').innerHTML=pair('Seats',selected.join(', ')||'None')+pair('Base fare',selected.length+' × '+money(r[4]))+pair('Fees','₹0')+'<hr>'+pair('Total',money(selected.length*r[4]))
  next.disabled=busy||selected.length!==count||!hasHold
 }
 function clock(){
  const left=Math.ceil((expires-Date.now())/1000)
  $('#clock').textContent=hasHold&&left>0?'Seats held for '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):''
 }
 if(!step){
  stage.innerHTML=`<h2>Choose your seats</h2><p>Select ${count} seat${count===1?"":"s"}. Seats are held for five minutes.</p>
  <div class="legend">${['free','mine','held','booked'].map((s,i)=>'<span class="'+s+'">'+['Available','Selected','Held','Booked'][i]+'</span>').join('')}</div><div id="decks"></div>`
  const double=r[6]==='2'
  if(double){
   $('#decks').insertAdjacentHTML('beforebegin','<div class="modes deckTabs"><button type="button" aria-pressed="true">Lower deck</button><button type="button" aria-pressed="false">Upper deck</button></div>')
   const tabs=document.querySelectorAll('.deckTabs button')
   tabs.forEach((tab,i)=>tab.onclick=()=>{
    tabs.forEach((item,j)=>item.setAttribute('aria-pressed',i===j))
    document.querySelectorAll('.deck').forEach((deck,j)=>deck.hidden=i!==j)
   })
  }
  for(let i=0;i<(double?2:1);i++){
   const deck=document.createElement('div');deck.className='deck';deck.hidden=i===1
   deck.innerHTML='<div class="bar">'+(double?(i?'Upper deck':'Lower deck'):'Front')+icon('bus')+'</div><div class="grid"></div>'
   $('#decks').append(deck)
   for(let n=i*10+1;n<=(double?10*(i+1):20);n++){
    const b=document.createElement('button');b.type='button';b.id='s'+n;b.disabled=true;b.textContent=String(n).padStart(2,'0')
    b.onclick=async()=>{
     if(busy)return
     const seats=selected.includes(n)?selected.filter(v=>v!==n):selected.concat(n)
     if(seats.length>count)return notice('Change the passenger count in your search to add more seats.')
     busy=true;version++;quote()
     try{
      await api('hold',{...trip,seats})
      names=seats.map(x=>names[selected.indexOf(x)]||'')
      selected=seats;save()
     }finally{busy=false;await refresh()}
    }
    deck.querySelector('.grid').append(b)
   }
  }
 }
 async function refresh(){
  if(busy)return
  const v=++version,map=await api('map',trip)
  if(v!==version)return
  const mine=map.filter(m=>m[1]==='mine').map(m=>+m[0])
  if(step===0){
   const updated=selected.filter(n=>mine.includes(n)).concat(mine.filter(n=>!selected.includes(n)))
   if(updated.length<selected.length)notice('A hold expired. Please select again.')
   names=updated.map(n=>names[selected.indexOf(n)]||'');selected=updated;save()
   for(const [n,s] of map){
    const b=$('#s'+n);b.className=s
    b.innerHTML='<strong>'+(r[6]==='2'?(+n>10?'U':'L'):'')+String(n).padStart(2,'0')+'</strong><small>'+(s==='held'?'Held':s==='booked'?'Booked':money(r[4]))+'</small>'
    b.disabled=['held','booked'].includes(s)
    b.setAttribute('aria-pressed',s==='mine');b.setAttribute('aria-label','Seat '+n+' '+(s==='mine'?'selected':s))
   }
  }
  hasHold=selected.length>0&&selected.every(n=>mine.includes(n))
  expires=Date.now()+Number(map.find(m=>m[1]==='mine')?.[2]||0)
  quote();clock()
  if(step&&!hasHold)stage.innerHTML='<h2>Seat hold ended</h2><p>Please select your seats again.</p>'+link('seats','Choose seats',trip,'primary')
 }
 if(step===1)stage.innerHTML='<h2>Passenger details</h2><p>Use the full name of each traveller.</p>'+selected.map((s,i)=>`<label>Seat ${s} · Full name<input required maxlength="60" value="${attr(names[i]||'')}" placeholder="Passenger name"></label>`).join('')
 if(step===2)stage.innerHTML='<h2>Review your trip</h2><p>'+esc(user)+'</p>'+selected.map((s,i)=>pair('Seat '+s,esc(names[i]))).join('')+'<hr><p>Each passenger receives a separate ticket. Cancel individual seats before departure in My bookings.</p>'+link('passengers','Edit passengers',trip)
 $('form').onsubmit=async e=>{
  e.preventDefault();if(busy||next.disabled)return
  if(step===1){
   names=Array.from(stage.querySelectorAll('input'),n=>n.value.trim())
   if(names.some(n=>!n))return notice('Enter a name for each seat.')
  }
  save()
  if(step<2)return location.assign(url(step?'review':'passengers',trip))
  busy=true;version++;quote()
  try{
   const result=await api('confirm',{...trip,seats:selected,names})
   sessionStorage.removeItem(key)
   sessionStorage.success=result.ids.join(',')
   location.replace(url('ticket',{ids:result.ids.join(','),back:trip.back,count}))
  }catch(e){busy=false;notice(e.message);await refresh()}
 }
 await refresh();poll(refresh,2000);setInterval(clock,1000)
}
function tripCard(t,staff=false){
 const [id,r,n,name,d,,,]=t,route=find(r)
 return `<article class="card result"><div>${badge(state(t))}<h3>${routeName(route)}</h3><small>${coach(route)}</small></div><div><strong>${dateText(d)}</strong><small>${hour(route[3])} IST · Seat ${n}</small></div>
 <div><strong>${pnr(id)}</strong><small>${esc(name)}</small></div>
 <div class="row">${staff?'':link('ticket','Ticket',{ids:id},'outline')}
 ${state(t)==='Upcoming'?link('cancel','Cancel',{id,staff:staff?1:0},'danger'):''}</div></article>`
}
async function tickets(){
 if(page==='bookings'){
  main.innerHTML=title('Travel history','My bookings')+'<div class="wrap"><div class="row tabs">'+['All','Upcoming','In transit','Completed','Cancelled'].map(v=>'<button>'+v+'</button>').join('')+'</div><div id="items" class="skeleton"></div></div>'
  let filter='All',last=''
  async function refresh(){
   const data=await api('tickets')
   document.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('active',b.textContent===filter);b.onclick=()=>{filter=b.textContent;refresh()}})
   const html=data.filter(t=>filter==='All'||state(t)===filter).map(t=>tripCard(t)).join('')||empty('No trips here','Your tickets will appear here when you book.')
   $('#items').className=''
   if(html!==last)$('#items').innerHTML=last=html
  }
  await refresh();poll(refresh);return
 }
 const staff=page==='cancel'&&admin&&q.get('staff')==='1',ids=q.get('ids')||q.get('id')||''
 const data=(await api(staff?'adminList':'tickets')).filter(t=>ids.split(',').includes(t[0]))
 if(!data.length)return main.innerHTML=empty('Ticket unavailable','Check your booking history.')
 if(page==='cancel'){
  const t=data[0],back=staff?'admin':'bookings'
  main.innerHTML=title('Booking management','Cancel ticket?')+`<section class="wrap card narrow"><h2>${routeName(find(t[1]))}</h2>
  <p>${pnr(t[0])} · ${dateText(t[4])}</p>${pair('Passenger',esc(t[3]))}${pair('Seat',t[2])}
  <hr><p>Cancellation releases this seat immediately. You will need to rebook to travel.</p>
  <div class="bar">${link(back,'Keep ticket')}<button class="primary" id="cancel">Confirm cancellation</button></div></section>`
  $('#cancel').onclick=async e=>{
   e.target.disabled=true
   try{await api(staff?'adminCancel':'cancel',{ticket:+t[0]});sessionStorage.message='Ticket cancelled. Seat released.';go(back)}
   finally{e.target.disabled=false}
  }
  return
 }
 const success=sessionStorage.success===ids;delete sessionStorage.success
 main.innerHTML=title('Digital tickets',success?'<span class="check">✓</span> Booking confirmed':'Your tickets',link('bookings','My bookings'))+
 '<div class="wrap narrow">'+data.map(([id,r,n,name,d],i)=>{
  const route=find(r)
  return `<section class="pass card"><div class="bar">${brand}${badge(state(data[i]))}</div><h2>${routeName(route)}</h2>
  <p>${coach(route)}</p><div class="bar"><strong>${dateText(d)}</strong><strong>${hour(route[3])} IST</strong></div>
  <div class="stub">${pair('PNR',pnr(id))}${pair('Passenger',esc(name))}${pair('Seat',n+(route[6]==='2'?(+n>10?' · Upper':' · Lower'):''))}${pair('Fare',money(route[4]))}</div>
  <small>Academic demo · Not valid for travel</small></section>`
 }).join('')+'<button id="print" class="primary wide">Print or save PDF</button></div>'
 if(q.get('back')>=today){
  const r=find(data[0][1])
  $('#print').insertAdjacentHTML('beforebegin',link('results','Choose return · '+esc(r[2])+' → '+esc(r[1]),{date:q.get('back'),from:r[2],to:r[1],count},'outline'))
 }
 $('#print').onclick=()=>window.print()
}
async function dispatch(){
 if(!admin)return go('home')
 main.innerHTML=title('Administration','Dispatch',badge('Local demo'))+`<div class="wrap">
 <details class="card"><summary>Add a coach and daily departure</summary>
 <form class="editor">${['Origin','Destination','Coach name','Departure (IST)','Fare (₹)','Duration (minutes)'].map((l,i)=>'<label>'+l+'<input required name="'+['from','to','coach','time','fare','minutes'][i]+'" '+(i<3?'maxlength="40"':i===3?'type="time"':'type="number" min="'+(i===4?1:15)+'"')+'></label>').join('')}
 <label>Layout<select name="decks"><option value="1">Single deck</option><option value="2">Double deck</option></select></label><button class="primary">Add departure</button></form></details>
 <div class="heading"><h2>Daily services</h2><input aria-label="Availability date" id="day" type="date" min="${today}" value="${tomorrow}"></div>
 <div id="services"></div><div class="heading"><h2>All bookings</h2><input type="search" placeholder="PNR or name" aria-label="Search bookings" id="query"></div><div id="items"></div></div>`
 $('form').onsubmit=async e=>{
  e.preventDefault()
  const b=Object.fromEntries(new FormData(e.target))
  for(const k of ['decks','fare','minutes'])b[k]=+b[k]
  const btn=$('.editor button');btn.disabled=true
  try{await api('adminAdd',b);e.target.reset();$('details').open=false;notice('Daily departure added.');await refresh()}
  finally{btn.disabled=false}
 }
 let data=[],previous='',v=0
 function draw(){
  const s=$('#query').value.toLowerCase()
  const html=data.filter(t=>(pnr(t[0])+' '+t[3]).toLowerCase().includes(s)).map(t=>tripCard(t,true)).join('')||'<p>No matching bookings.</p>'
  if(html!==previous)$('#items').innerHTML=previous=html
 }
 let last=''
 async function refresh(){
  const current=++v,date=$('#day').value
  if(!date||date<today)return
  routes=(await api('info')).routes
  const html=(await Promise.all(routes.map(async r=>{
   const map=await api('map',{route:+r[0],date})
   const count=s=>map.filter(m=>m[1]===s).length
   return `<article class="card result"><div><small>${coach(r)}</small><h3>${routeName(r)}</h3></div><div>${hour(r[3])} IST · ${duration(r)}<small>${money(r[4])} per seat</small></div>
   <div>${count('free')} free · ${count('booked')} booked<small>${20-count('free')-count('booked')} held</small></div>
   <button class="outline" value="${r[0]}">${+r[8]?'Pause sales':'Resume sales'}</button></article>`
  }))).join('')
  if(current!==v)return
  if(html!==last){
   $('#services').innerHTML=last=html
   document.querySelectorAll('#services button').forEach(b=>b.onclick=async()=>{
    await api('adminToggle',{route:+b.value,running:1-find(b.value)[8]});await refresh()
   })
  }
  data=await api('adminList');draw()
 }
 $('#query').oninput=draw;$('#day').onchange=refresh
 await refresh();poll(refresh,5000)
}
async function start(){
 if(page==='index')return login()
 const info=await api('info')
 if(typeof info.admin!=='boolean')throw Error('Restart Open-BusGo.cmd to load the upgraded server.')
 ;({user,admin,today,routes}=info)
 tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10)
 header()
 if(sessionStorage.message){notice(sessionStorage.message);delete sessionStorage.message}
 if(page==='home')return home()
 if(page==='results')return results()
 if(['seats','passengers','review'].includes(page))return checkout()
 if(['ticket','cancel','bookings'].includes(page))return tickets()
 if(page==='admin')return dispatch()
 const data=await api('tickets')
 main.innerHTML=title('Your account','Profile')+`<section class="wrap card narrow">${badge(admin?'Administrator':'Passenger')}<h2>${esc(user)}</h2>
 ${pair('Upcoming',data.filter(t=>state(t)==='Upcoming').length)}${pair('Completed',data.filter(t=>state(t)==='Completed').length)}
 <hr><div class="bar">${link('bookings','My bookings →')}<button id="out" class="outline">Sign out</button></div></section>`
 $('#out').onclick=async()=>{await api('logout');sessionStorage.clear();location.replace('/')}
}
start().catch(e=>{main.innerHTML=empty('Unable to load this page',esc(e.message))})

