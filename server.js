const http=require('node:http'), fs=require('node:fs'), crypto=require('node:crypto')
const {spawn}=require('node:child_process')
const cloud=process.env.BUSGO_CLOUD==='1'
const port=Number(cloud?(process.env.PORT||80):(process.env.BUS_PORT||8787)), host='127.0.0.1:'+port
const java=spawn('java',['-Dfile.encoding=UTF-8','-cp','out'+require('node:path').delimiter+process.argv[2],'bus.WebDesk'],{stdio:['pipe','pipe','inherit'],windowsHide:true})
const queue=[], sessions=new Map()
let rows=[]
java.on('exit',()=>process.exit(1))
process.on('SIGINT',()=>java.stdin.end())
require('node:readline').createInterface({input:java.stdout}).on('line',line=>{
  if(line==='READY')return initialize()
  if(line!=='.') return rows.push(line.split('\t'))
  const {resolve,reject}=queue.shift()
  if(rows[0]?.[0].startsWith('!')) reject(Error(rows[0][0].slice(1)))
  else resolve(rows)
  rows=[]
})
function sql(...args){
  return new Promise((resolve,reject)=>{
    queue.push({resolve,reject})
    java.stdin.write(args.join('\t')+'\n')
  })
}
const random=()=>crypto.randomBytes(32).toString('hex')
const hash=(pass,salt)=>crypto.scryptSync(pass,salt,64).toString('hex')
const file='data/users.json'
if(!cloud)fs.mkdirSync('data',{recursive:true})
async function initialize(){
 const old=!cloud&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{}
 for(const [email,u] of Object.entries(old)){
  if(!(await sql('salt',email)).length)await sql('join',email,u.salt,u.key,'passenger')
 }
 for(const [email,password,role] of [['demo@busgo.in','BusGo123','passenger'],['dispatch@busgo.local','CoachDesk26','admin']]){
  if(cloud&&role==='admin')continue
  if(!(await sql('salt',email)).length){
    const salt=random()
    await sql('join',email,salt,hash(password,salt),role)
  }
 }
 server.listen(port,cloud?'0.0.0.0':'127.0.0.1',()=>{
  console.log('Open http://'+host)
  if(process.env.BUS_OPEN==='1') spawn('explorer.exe',['http://'+host],{windowsHide:true})
 })
}
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
const clean=(value,max=40)=>{
 if(typeof value!=='string'||/[\x00-\x1f\x7f]/.test(value)||!value.trim()||value.length>max)throw Error('Check the required fields.')
 return value.trim()
}
const server=http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 const send=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 try{
  if(path==='/health')return send({ok:true})
  if(!cloud&&req.headers.host!==host)return send({},403)
  const sid=req.headers.cookie?.match(/(?:^|; )busgo=([a-f0-9]+)/)?.[1]
  const session=sessions.get(sid), user=session?.until>Date.now()?session.email:null
  const admin=!!user&&session.role==='admin'
  if(req.method==='GET'){
    const page=path==='/'?'/index.html':path
    if(!/^\/(index|home|results|seats|passengers|review|ticket|bookings|cancel|profile|admin)\.html$|^\/(app\.js|style\.css|hero\.png)$/.test(page))return send({},404)
    if(page.endsWith('.html')&&page!=='/index.html'&&(!user||(page==='/admin.html'&&!admin))){
      res.writeHead(302,{Location:user?'/home.html':'/'});return res.end()
    }
    const type={html:'text/html; charset=utf-8',css:'text/css',js:'application/javascript',png:'image/png'}[page.split('.')[1]]
    res.setHeader('Content-Type',type)
    if(type==='image/png') res.setHeader('Cache-Control','private, max-age=86400')
    return res.end(fs.readFileSync('web'+page))
  }
  if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!==(cloud?'https://'+req.headers.host:'http://'+host)))return send({},403)
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>3000)return send({},413)}
  const b=JSON.parse(body)
  if(path==='/login'||path==='/register'){
    const email=clean(b.email,100).toLowerCase(),pass=b.password
    if(!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)||typeof pass!=='string'||pass.length<8)throw Error('Enter a valid email and at least 8 password characters.')
    if(cloud&&email==='dispatch@busgo.local')throw Error('Dispatch is local only.')
    if(path==='/register'){
      const salt=random()
      await sql('join',email,salt,hash(pass,salt),'passenger')
    }
    const salt=(await sql('salt',email))[0]?.[0]||random()
    const role=(await sql('verify',email,hash(pass,salt)))[0]?.[0]
    if(!role||(cloud&&role==='admin'))throw Error('Incorrect email or password.')
    const id=random()
    sessions.delete(sid)
    sessions.set(id,{email:cloud&&email==='demo@busgo.in'?'guest-'+random().slice(0,24):email,role,until:Date.now()+86400000})
    res.setHeader('Set-Cookie','busgo='+id+'; HttpOnly; SameSite=Strict; Path=/'+(cloud?'; Secure':''))
    return send({email,role})
  }
  if(!user)return send({error:'Sign in again.'},401)
  if(path==='/logout'){sessions.delete(sid);return send({})}
  if(path==='/info')return send({user:user.startsWith('guest-')?'demo@busgo.in':user,admin,today:today(),routes:await sql('routes',user)})
  if(path==='/search')return send(await sql('search',user,clean(b.from),clean(b.to)))
  if(path==='/tickets')return send(await sql('tickets',user))
  if(path.startsWith('/admin')&&!admin)return send({error:'Administrator access required.'},403)
  if(path==='/adminList')return send(await sql('adminList',user))
  if(path==='/adminAdd'){
    const from=clean(b.from),to=clean(b.to),coach=clean(b.coach)
    if(from.toLowerCase()===to.toLowerCase()||![from,to,coach].every(s=>/^[\p{L}0-9 .'-]+$/u.test(s))||
       !/^([01]\d|2[0-3]):[0-5]\d$/.test(clean(b.time))||![1,2].includes(b.decks)||
       !Number.isInteger(b.fare)||b.fare<1||b.fare>50000||!Number.isInteger(b.minutes)||b.minutes<15||b.minutes>1440)
       throw Error('Check cities, departure, duration and fare.')
    return send(await sql('adminAdd',user,from,to,b.time,b.fare,coach,b.decks,b.minutes))
  }
  if(path==='/adminToggle'&&Number.isInteger(b.route)&&[0,1].includes(b.running))return send(await sql('adminToggle',user,b.route,b.running))
  if(['/cancel','/adminCancel'].includes(path)&&Number.isInteger(b.ticket)){
    const t=(await sql(path==='/cancel'?'tickets':'adminList',user)).find(t=>+t[0]===b.ticket)
    if(!t)throw Error('Ticket not found.')
    const r=(await sql('routes',user)).find(r=>r[0]===t[1])
    if(Date.parse(t[4]+'T'+r[3]+':00+05:30')<=Date.now())throw Error('This coach has departed.')
    return send(await sql(path.slice(1),user,b.ticket))
  }
  const {route,date}=b
  if(!Number.isInteger(route)||typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||date<today()||!Date.parse(date)||new Date(date).toISOString().slice(0,10)!==date)throw Error('Choose a valid journey date.')
  if(path==='/seats'||path==='/map'){
    const map=await sql('map',user,route,date,sid)
    return send(path==='/map'?map:map.filter(r=>['mine','free'].includes(r[1])).map(r=>+r[0]))
  }
  const trip=(await sql('routes',user)).find(r=>+r[0]===route)
  if(!trip||Date.parse(date+'T'+trip[3]+':00+05:30')<=Date.now())throw Error('Departure has passed. Choose another date.')
  const seats=path==='/book'?[b.seat]:b.seats
  if(!Array.isArray(seats)||seats.length>6||new Set(seats).size!==seats.length||!seats.every(n=>Number.isInteger(n)&&n>=1&&n<=20))throw Error('Choose up to six different seats.')
  if(path==='/hold')return send(await sql('hold',user,route,date,sid,seats.join(',')))
  if(path==='/confirm'||path==='/book'){
    const names=path==='/book'?[b.name]:b.names
    if(!seats.length||!Array.isArray(names)||names.length!==seats.length)throw Error('Enter each passenger name.')
    const result=await sql(path.slice(1),user,route,date,sid,seats.join(','),...names.map(n=>clean(n,60)))
    return send({ticket:result[0][0],ids:result.map(r=>r[0]),total:result.reduce((s,r)=>s+Number(r[1]),0)})
  }
  throw Error('Invalid request.')
 }catch(e){send({error:e.code?'Local service unavailable.':e.message},400)}
})
