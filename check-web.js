const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'busgo-'))
for(const item of ['server.js','web','schema.sql','out'])fs.cpSync(item,path.join(tmp,item),{recursive:true})
const url='http://127.0.0.1:18787'
const child=spawn(process.execPath,['server.js',path.resolve(process.argv[2])],{cwd:tmp,env:{...process.env,BUS_OPEN:'0',BUS_PORT:'18787'},windowsHide:true,stdio:['ignore','pipe','inherit']})
const timeout=setTimeout(()=>{child.kill();throw Error('Startup timeout')},20000)
child.stdout.once('data',async()=>{
 clearTimeout(timeout)
 try{
  function client(){
   let cookie=''
   return async function request(action,body={},expected=200){
    const r=await fetch(url+'/'+action,{method:'POST',headers:{cookie,'Content-Type':'application/json',origin:url},body:JSON.stringify(body)})
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
    const data=await r.json()
    assert.equal(r.status,expected,JSON.stringify(data))
    return data
   }
  }
  const a=client(),b=client()
  assert.match(await (await fetch(url)).text(),/Sign in/)
  await a('tickets',{},401)
  await a('login',{email:'demo@busgo.in',password:'wrongpass'},400)
  await a('login',{email:'demo@busgo.in',password:'BusGo123'})
  const account={email:'test@example.com',password:'Sample123'}
  await b('register',account)
  await b('logout')
  await b('login',account)
  const info=await a('info')
  assert.equal(info.routes.find(r=>r[1]==='Chennai'&&r[2]==='Bangalore')[0],'104')
  const trip={route:104,date:'2099-01-01',seat:7,name:"O'Neil"}
  assert.equal((await a('seats',trip)).length,20)
  const both=await Promise.allSettled([a('book',trip),b('book',trip)])
  assert.equal(both.filter(r=>r.status==='fulfilled').length,1)
  assert.match(both.find(r=>r.reason).reason.message,/Seat unavailable|Seat already booked/)
  const [winner,other]=both[0].status==='fulfilled'?[a,b]:[b,a]
  const ticket=+both.find(r=>r.value).value.ticket
  assert.equal((await winner('tickets'))[0][3],trip.name)
  assert.deepEqual(await other('tickets'),[])
  assert(!(await other('seats',trip)).includes(7))
  assert((await other('seats',{...trip,date:'2099-01-02'})).includes(7))
  await other('cancel',{ticket},400)
  await winner('cancel',{ticket})
  await winner('cancel',{ticket},400)
  assert.equal((await winner('tickets'))[0][5],'0')
  assert((await other('seats',trip)).includes(7))
  await other('book',trip)
  const admin=client()
  await a('adminList',{},403)
  await a('adminAdd',{},403)
  await admin('login',{email:'dispatch@busgo.local',password:'CoachDesk26'})
  const service={from:'Mysore',to:'Pune',time:'22:30',coach:'Dawn',fare:575,minutes:620,decks:2}
  const id=+(await admin('adminAdd',service))[0][0]
  const run={route:id,date:trip.date}
  assert.equal((await b('search',service))[0][5],'Dawn')
  await admin('adminToggle',{route:id,running:0})
  assert.deepEqual(await b('search',service),[])
  await b('hold',{...run,seats:[1]},400)
  await admin('adminToggle',{route:id,running:1})
  await a('hold',{...run,seats:[1,11]})
  assert.equal((await b('map',run))[10][1],'held')
  await b('hold',{...run,seats:[11]},400)
  await b('book',{...run,seat:11,name:'Other'},400)
  await a('confirm',{...run,seats:[1,12],names:['Ann','Ray']},400)
  assert.equal((await a('map',run))[0][1],'mine')
  await a('hold',{...run,seats:[]})
  assert.equal((await b('seats',run)).length,20)
  await a('hold',{...run,seats:[2,13]})
  const confirmed=await a('confirm',{...run,seats:[2,13],names:['Ann','Ray']})
  assert.equal(confirmed.total,1150)
  assert.equal((await a('tickets')).filter(t=>confirmed.ids.includes(t[0])).length,2)
  assert.equal((await admin('adminList')).filter(t=>confirmed.ids.includes(t[0])).length,2)
  await admin('adminCancel',{ticket:+confirmed.ids[0]})
  assert.equal((await b('seats',run)).length,19)
  await a('cancel',{ticket:+confirmed.ids[1]})
  assert.equal((await b('seats',run)).length,20)
  for(const p of ['home','ticket','review','results','passengers','cancel','bookings','seats','profile','admin']){
    const response=await fetch(url+'/'+p+'.html',{redirect:'manual'})
    assert.equal(response.status,302)
  }
  console.log('PASS: admin permissions, schedule creation, sales pause/resume, search, seat holds, group fares, tickets, admin cancellations, protected pages')
  await winner('logout')
  await winner('info',{},401)
  console.log('PASS: login, registration, routes, race, date isolation, ownership, cancellation, rebooking and logout')
 }finally{child.kill()}
})


