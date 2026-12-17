// One row per security and holding month. All descriptors must predate entry.
export const keys=['momentum','quality','value','revision','lowvol','reversal']
export const header=['month','id','size',...keys,'ret']
export const presets={
 'Quality momentum':'0.6*momentum + 0.4*quality',
 'Value & quality':'0.5*value + 0.5*quality',
 'Earnings revision':'revision',
 'Low volatility':'lowvol',
 'Short reversal':'reversal',
 'Price momentum':'momentum'
}
export const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
export const sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/Math.max(1,a.length-1))}
function rank(arr){
 const sorted=arr.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]),result=[]
 for(let i=0,j;i<arr.length;i=j){
  j=i+1;while(j<arr.length&&sorted[j][0]===sorted[i][0])j++
  for(let k=i;k<j;k++)result[sorted[k][1]]=(i+j-1)/2
 }return result
}
function corr(a,b){
 const x=rank(a),y=rank(b),m=(a.length-1)/2
 let s=0,v=0,w=0
 x.forEach((t,i)=>{s+=(t-m)*(y[i]-m);v+=(t-m)**2;w+=(y[i]-m)**2})
 return v*w?s/Math.sqrt(v*w):null
}
export function parse(s){
 if(typeof s!=='string'||s.length>180)throw Error('Use a formula up to 180 characters.')
 s=s.replace(/\s+/g,'')
 const weights=keys.map(()=>0),term=/([+-]?)(?:(\d+(?:\.\d+)?)\*)?([a-z]+)/gy
 for(let i=0;i<s.length;){
  const t=term.exec(s)
  if(!t||(i&&!t[1])||!keys.includes(t[3])||Number(t[2]||1)>100)throw Error('Use signed sums such as 0.6*quality + 0.4*value.')
  weights[keys.indexOf(t[3])]+=(t[1]==='-'?-1:1)*Number(t[2]||1)
  i=term.lastIndex
 }
 const scale=weights.reduce((s,x)=>s+Math.abs(x),0)
 if(!scale)throw Error('At least one weight must be nonzero.')
 return weights.map(x=>x/scale)
}
export function sample(){
 let seed=1217
 const u=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)+1)/4294967297
 const z=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())
 const state=Array.from({length:150},()=>keys.map(z)),rows=[]
 for(let t=0;t<120;t++){
  const month=new Date(Date.UTC(2016,t,1)).toISOString().slice(0,7),market=.005+.035*z(),style=keys.map(()=>.009*z())
  state.forEach((a,i)=>{
   const f=a.map((x,k)=>{let p=[.83,.96,.93,.65,.92,.15][k];return a[k]=p*x+Math.sqrt(1-p*p)*z()})
   const ret=Math.max(-.95,market+.074*z()+f.reduce((s,x,k)=>s+x*(style[k]+[.001,.0012,.0005,.0015,0,.0002][k]),0))
   rows.push([month,'SIM'+String(i+1).padStart(3,'0'),['Large','Mid','Small'][i%3],...f.map(x=>+x.toFixed(6)),+ret.toFixed(7)])
  })
 }return rows
}
export function readCSV(csv){
 const lines=csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/)
 if(lines.shift()!==header.join(','))throw Error('Header mismatch. Download the sample for the exact column order.')
 if(lines.length>300000)throw Error('Maximum 300,000 rows.')
 const ids=new Set(),data=lines.map((l,i)=>{
  const [m,id,size,...v]=l.split(',').map(x=>x.trim())
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(id)||!['Large','Mid','Small'].includes(size)||v.length!==7||v.some(x=>!x||!Number.isFinite(+x)||Math.abs(+x)>1e12)||+v[6]<-1||ids.has(m+'/'+id))throw Error('Invalid or duplicate CSV row '+(i+2))
  ids.add(m+'/'+id);return [m,id,size,...v.map(Number)]
 })
 const months=[...new Set(data.map(r=>r[0]))].sort()
 if(months.length<12||months.some((m,i)=>i&&Date.parse(m+'-01')-Date.parse(months[i-1]+'-01')>32*864e5))throw Error('Provide at least 12 consecutive months.')
 return data
}
function trade(rows,n,prev,bps){
 const held=rows.slice(0,n),target=new Map(held.map(r=>[r[1],1/n]))
 let volume=0
 for(const id of new Set([...prev.keys(),...target.keys()]))volume+=Math.abs((target.get(id)||0)-(prev.get(id)||0))
 const gross=mean(held.map(r=>r[9]))
 if(gross<=-1)throw Error('Portfolio exhausted.')
 const next=new Map(held.map(r=>[r[1],(1+r[9])/n/(1+gross)]))
 return {net:(1-volume*bps/10000)*(1+gross)-1,volume,next,gross}
}
export function run(rows,{formula=presets['Quality momentum'],size='All',cost=10,top=20,months=0}={}){
 const w=parse(formula),by=new Map()
 if(!Number.isFinite(cost)||cost<0||cost>200||![10,20,30,50].includes(top))throw Error('Check portfolio settings.')
 for(const row of rows){
  if(!by.has(row[0]))by.set(row[0],[])
  if(size==='All'||row[2]===size)by.get(row[0]).push(row)
 }
 let prior=new Map(),bench=new Map(),nav=1,ref=1,peak=1
 const bucket=[[],[],[],[],[]]
 const path=[...by.keys()].sort().slice(-months).map(month=>{
  const a=by.get(month),n=a.length
  if(n<10)throw Error('Need at least 10 names in each selected month. Check '+month+'.')
  const score=a.map(()=>0)
  w.forEach((v,k)=>{if(!v)return;const x=a.map(r=>r[3+k]),m=mean(x),d=sd(x)||1;x.forEach((x,i)=>score[i]+=v*(x-m)/d)})
  const ic=corr(score,a.map(r=>r[9]))
  if(score.every(x=>x===score[0]))throw Error('No cross-sectional variation in '+month)
  const sorted=a.map((r,i)=>[r,score[i]]).sort((x,y)=>y[1]-x[1]||(x[0][1]<y[0][1]?-1:1)).map(x=>x[0])
  bucket.forEach((b,k)=>b.push(mean(sorted.slice(Math.floor(n*(4-k)/5),Math.floor(n*(5-k)/5)).map(r=>r[9]))))
  const count=Math.ceil(n*top/100),p=trade(sorted,count,prior,cost),q=trade(sorted,n,bench,cost)
  prior=p.next;bench=q.next;nav*=1+p.net;ref*=1+q.net;peak=Math.max(peak,nav)
  return {month,nav,ref,drawdown:nav/peak-1,ic,turnover:p.volume,net:p.net,benchmark:q.net,gross:p.gross,count,n}
 })
 const ic=path.map(p=>p.ic).filter(x=>x!==null),r=path.map(p=>p.net),ann=x=>x**(12/path.length)-1
 if(!ic.length)throw Error('Returns have no cross-sectional variation.')
 return {path,buckets:bucket.map(mean),cagr:ann(nav),base:ann(ref),sharpe:sd(r)?mean(r)/sd(r)*Math.sqrt(12):null,dd:Math.min(...path.map(p=>p.drawdown)),ic:mean(ic),icir:sd(ic)?mean(ic)/sd(ic):null,turn:mean(path.map(p=>p.turnover))}
}
