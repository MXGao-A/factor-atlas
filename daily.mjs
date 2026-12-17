// Node 22+. Run only on your private machine. No credentials are sent to Pages.
import {readFile,mkdir,writeFile,rename,access} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {run,readCSV,parse,keys,sample,header} from './docs/engine.mjs'
import {join} from 'node:path'
const env=process.env, demo=process.argv.includes('--demo'),ai=process.argv.includes('--ai')
const date=new Date().toISOString().slice(0,10)
const dir=env.ATLAS_DIR||'./private',hash=s=>createHash('sha256').update(s).digest('hex')
if(!demo&&!env.PANEL_FILE&&!env.PANEL_URL) throw Error('Set PANEL_FILE or PANEL_URL, or explicitly use --demo.')
if(env.PANEL_FILE&&env.PANEL_URL)throw Error('Use only one input.')
async function remote(){
 const url=new URL(env.PANEL_URL)
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Use an HTTPS panel endpoint.')
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(60000),headers:env.PANEL_TOKEN?{Authorization:'Bearer '+env.PANEL_TOKEN}:{}})
 if(!res.ok)throw Error('Panel request failed: '+res.status)
 return res.text()
}
const csv=demo?[header,...sample()].map(r=>r.join(',')).join('\n'):env.PANEL_FILE?await readFile(env.PANEL_FILE,'utf8'):await remote()
const data=readCSV(csv),digest=hash(csv),months=[...new Set(data.map(r=>r[0]))].sort()
if(!demo&&(months.at(-1)>=date.slice(0,7)||Date.parse(date)-Date.parse(months.at(-1)+'-01')>70*864e5))throw Error('Incomplete or stale monthly panel.')
await mkdir(dir,{recursive:true,mode:0o700})
const file=join(dir,[date,demo?'demo':'panel',ai?'ai':'rules',digest.slice(0,12)].join('-')+'.json')
try{await access(file);console.log('Already processed',file);process.exit(0)}catch(e){if(e.code!=='ENOENT')throw e}
const fields=keys.join(', ')
const prompt='Return only a JSON object {"candidates":[{"formula":"quality + momentum","hypothesis":"economic rationale and failure condition"}]}. Propose 3 distinct exploratory equity factor hypotheses. Use only '+fields+' as standardized positive descriptors. Grammar: signed sums of descriptors, optional decimal weights with *. No code. Seed theme for '+date+': '+keys[Math.floor(Date.parse(date)/864e5)%6]+'.'
async function propose(){
 if(!env.OPENAI_API_KEY||!env.OPENAI_MODEL)throw Error('Set model and key on the private host.')
 const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL,store:false,input:prompt,max_output_tokens:1200,text:{format:{type:'json_object'}}})})
 if(!res.ok)throw Error('Model request failed: '+res.status)
 const obj=await res.json()
 return JSON.parse(obj.output.flatMap(o=>o.content||[]).find(x=>x.type==='output_text').text).candidates
}
const start=Math.floor(Date.parse(date)/864e5)%keys.length
const ideas=ai?await propose():[0,1,2].map(i=>({formula:keys[(i+start)%6]+' + '+keys[(i+start+2)%6],hypothesis:'Exploratory equal-weight pair. Check redundancy and implementation cost.'}))
if(!Array.isArray(ideas)||ideas.length<1||ideas.length>3)throw Error('Expected one to three research ideas.')
const seen=new Set(),candidates=[],rejected=[]
for(const item of ideas){
 try{
  const {formula,hypothesis}=item
  if(typeof hypothesis!=='string'||!hypothesis.trim()||hypothesis.length>800)throw Error('Invalid hypothesis')
  const id=hash(JSON.stringify(parse(formula).map(x=>+x.toFixed(7))))
  if(seen.has(id))throw Error('Duplicate normalized weights')
  seen.add(id)
  const {path,...stats}=run(data,{formula})
  candidates.push({id,formula,hypothesis,stats,stressCagr:run(data,{formula,cost:50}).cagr})
 }catch(e){rejected.push({reason:e.message})}
}
const report={date,mode:demo?'synthetic':'supplied monthly panel',engine:hash(await readFile(new URL('./docs/engine.mjs',import.meta.url))),digest,model:ai?env.OPENAI_MODEL:'rules',prompt:ai?prompt:null,first:months[0],last:months.at(-1),settings:{top:20,cost:10,size:'All'},status:'exploratory only',candidates,rejected}
await writeFile(join(dir,digest+'.csv'),csv,{mode:0o600})
await writeFile(file+'.tmp',JSON.stringify(report,null,2),{mode:0o600});await rename(file+'.tmp',file)
console.log(file,candidates.length,'accepted formulas,',rejected.length,'rejected')
if(!candidates.length)process.exitCode=1
