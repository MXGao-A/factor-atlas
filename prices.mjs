import {mkdir,writeFile,rename} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const token=process.env.TIINGO_TOKEN
if(!token)throw Error('Provide TIINGO_TOKEN privately.')
const response=await fetch('https://api.tiingo.com/tiingo/daily/prices',{headers:{Authorization:'Token '+token,Accept:'application/json'},signal:AbortSignal.timeout(90000),redirect:'error'})
if(!response.ok)throw Error('End of day download failed: '+response.status)
const rows=await response.json()
if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r.ticker||!/^\d{4}-\d\d-\d\d/.test(r.date)||!Number.isFinite(r.close)))throw Error('Unexpected Tiingo response')
const day=rows.map(r=>r.date.slice(0,10)).sort().at(-1)
if(Date.now()-Date.parse(day)>6*86400000)throw Error('Stale feed')
const dir=join(process.env.ATLAS_DIR||'./private','eod')
await mkdir(dir,{recursive:true,mode:0o700})
const data=JSON.stringify(rows),file=join(dir,day+'-'+createHash('sha256').update(data).digest('hex').slice(0,16)+'.json')
await writeFile(file+'.tmp',data,{mode:0o600});await rename(file+'.tmp',file)
console.log('Last date',day,'records',rows.length)
