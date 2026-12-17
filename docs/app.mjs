import {sample,run,readCSV,keys,header,presets,parse} from './engine.mjs'
const $=s=>document.querySelector(s),on=(s,fn)=>$(s).onclick=fn,pct=n=>(100*n).toFixed(2)+'%',fmt=n=>n==null?'—':n.toFixed(3)
const demo=sample(),dialog=$('dialog'),body=$('#body'),canvas=$('canvas'),ctx=canvas.getContext('2d')
let rows=demo,result,cfg,tab=0,name,stash=JSON.parse(localStorage.getItem('atlas-v1')||'[]'),timer
function toast(t){$('#toast').textContent=t;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,2500)}
function modal(title,html){$('#dtitle').textContent=title;body.innerHTML=html;if(!dialog.open)dialog.showModal()}
on('#close',()=>dialog.close());on('#lab',()=>scrollTo({top:0,behavior:'smooth'}))
function btn(t,fn){const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=fn;return b}
const options=Object.keys(presets)
for(const k of [...options,'Custom signal'])$('#preset').add(new Option(k,k))
$('#preset').onchange=()=>{if(presets[$('#preset').value])$('#formula').value=presets[$('#preset').value]}
$('#formula').oninput=()=>$('#preset').value='Custom signal'
keys.forEach(k=>$('#tokens').append(btn(k,()=>{const f=$('#formula');f.value+=(f.value.trim()?' + ':'')+k;f.oninput();f.focus()})))
function set(c={formula:presets[options[0]],size:'All',top:20,cost:10,months:0}){
 $('#preset').value=options.find(k=>presets[k]===c.formula)||'Custom signal'
 for(const k of Object.keys(c))$('#'+k).value=c[k]+(k==='top'?'%':'')
}
function calculate(){
 const c={formula:$('#formula').value.trim(),size:$('#size').value,cost:+$('#cost').value,top:parseInt($('#top').value),months:+$('#months').value}
 try{
  if(c.months>new Set(rows.map(r=>r[0])).size)throw Error('Choose a shorter lookback.')
  const next=run(rows,c)
  result=next;cfg=c;name=options.find(k=>presets[k]===c.formula)||'Custom signal'
  $('#error').textContent=''
 }catch(e){$('#error').textContent=e.message+' Previous results retained.';return false}
 const {path,cagr,base,ic,icir,turn,dd,sharpe,buckets}=result,end=path.at(-1)
 $('#dataset').textContent=rows===demo?'Synthetic data':'Local CSV'
 $('#name').textContent=name;$('#dates').textContent=path[0].month+' — '+end.month+'  /  '+path.length+' monthly periods'
 $('#metrics').innerHTML=[['Net CAGR',pct(cagr),'Benchmark '+pct(base)],['Sharpe ratio',sharpe?.toFixed(2)??'—','Risk-free rate 0%'],['Max drawdown',pct(dd),'Month-end NAV'],['Mean Rank IC',fmt(ic),'Monthly ICIR '+fmt(icir)]].map(([k,v,d])=>'<div class="metric">'+k+'<strong>'+v+'</strong><span>'+d+'</span></div>').join('')
 $('#foot').innerHTML='<span>'+c.size+' caps · Top '+c.top+'% · '+c.cost+' bps per side</span><span>Avg. traded '+pct(turn)+' / month</span>'
 $('#bars').innerHTML=buckets.map((v,i)=>'<div>'+pct(v)+'<i style="height:'+Math.abs(v)/Math.max(1e-9,...buckets.map(Math.abs))*70+'px;'+(v<0?'background:#c77b56':'')+'"></i>Q'+(i+1)+'</div>').join('')
 $('#stress').innerHTML=[0,10,25,50].map(cost=>'<div class="row">'+cost+' bps<strong>'+pct(run(rows,{...c,cost}).cagr)+'</strong></div>').join('')
 draw();return true
}
$('#config').onsubmit=e=>{e.preventDefault();if(calculate()){toast('Backtest complete');scrollTo({top:0,behavior:'smooth'})}}
on('#reset',()=>{set();calculate()})
const mobile=btn('Settings',()=>$('.control').scrollIntoView({behavior:'smooth'}));mobile.id='mobile';mobile.style.display='none';$('.actions').prepend(mobile)
function draw(mx){
 if(!result)return
 const a=result.path,W=canvas.clientWidth,H=canvas.clientHeight,d=devicePixelRatio
 canvas.width=W*d;canvas.height=H*d;ctx.scale(d,d)
 const data=tab?[a.map(p=>tab===1?p.drawdown:p.ic)]:[[1,...a.map(p=>p.nav)],[1,...a.map(p=>p.ref)]]
 const print=x=>x===null?'—':tab===0?'$'+(x*100).toFixed(1):tab===1?pct(x):fmt(x)
 $('#ptitle').textContent=['Growth of $100','Drawdown','Monthly Rank IC'][tab]
 $('#legend').innerHTML=tab?'<span>'+['','Net strategy','Spearman correlation'][tab]+'</span>':'<span>Strategy '+print(a.at(-1).nav)+'</span><span>Equal weight '+print(a.at(-1).ref)+'</span>'
 let lo=Math.min(...data.flat(),tab?0:1),hi=Math.max(...data.flat(),tab?0:1),gap=(hi-lo||1)*.07;hi+=gap;lo-=gap
 const n=data[0].length,X=i=>58+(W-80)*i/(n-1),Y=v=>16+(H-52)*(hi-v)/(hi-lo)
 const line=(x,y,u,v,c)=>{ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=1;ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()}
 ctx.font='12px Arial';ctx.fillStyle='#707e78'
 for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;line(58,Y(v),W-15,Y(v),'#e8ece6');ctx.fillText(tab===0?'$'+Math.round(v*100):tab===1?Math.round(v*100)+'%':v.toFixed(2),3,Y(v)+4)}
 const ticks=W>540?6:3
 for(let i=0;i<ticks;i++){let j=Math.round((n-1)*i/(ticks-1));ctx.fillText(a[Math.max(0,j-(tab?0:1))].month,X(j)-23,H-9)}
 data.forEach((s,k)=>{
  if(tab===2){s.forEach((v,i)=>{if(v==null)return;ctx.fillStyle=v>=0?'#14826a':'#d48a5d';const w=(W-80)/n*.76;ctx.fillRect(X(i)-w/2,Y(0),w,Y(v)-Y(0))});return}
  const color=k?'#d48449':'#08765c'
  ctx.beginPath();s.forEach((v,i)=>i?ctx.lineTo(X(i),Y(v)):ctx.moveTo(X(i),Y(v)))
  ctx.strokeStyle=color;ctx.lineWidth=k?2:2.6;ctx.setLineDash(k?[6,4]:[]);ctx.stroke();ctx.setLineDash([])
  if(!k){let g=ctx.createLinearGradient(0,16,0,H);g.addColorStop(0,'#239d772d');g.addColorStop(1,'#239d7700');ctx.lineTo(X(n-1),H-36);ctx.lineTo(58,H-36);ctx.closePath();ctx.fillStyle=g;ctx.fill()}
  ctx.beginPath();ctx.arc(X(n-1),Y(s.at(-1)),4,0,7);ctx.fillStyle=color;ctx.fill()
 })
 let out=$('output');out.hidden=mx===undefined
 if(!out.hidden){const i=Math.max(0,Math.min(n-1,Math.round((mx-58)/(W-80)*(n-1))))
 line(X(i),12,X(i),H-36,'#8d9d93');out.style.left=Math.max(1,Math.min(W-164,X(i)+8))+'px';out.style.top='6px'
 out.textContent=(!tab&&!i?'Initial':a[i-(tab?0:1)].month)+'\n'+data.map((s,k)=>(k?'Benchmark ':['Strategy ','Drawdown ','IC '][tab])+print(s[i])).join('\n')}
}
canvas.onpointermove=e=>draw(e.offsetX);canvas.onpointerleave=()=>draw();new ResizeObserver(()=>draw()).observe(canvas)
;[...$('#plot').children].forEach((b,i)=>b.onclick=()=>{$('#plot .active').className='';b.className='active';tab=i;draw()})
function csv(lines,file){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([lines.map(a=>a.join(',')).join('\n')],{type:'text/csv'}));link.download=file+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
on('#export',()=>csv([Object.keys(result.path[0]),...result.path.map(Object.values)],'atlas-monthly'))
on('#source',()=>{
 modal('Data source','<p>The demo contains 150 simulated equities over 120 months. It includes an artificial relationship between scores and returns. No market performance is implied.</p><button id="template">Download sample CSV</button> <button id="demo">Use demo</button><h3>Import a local panel</h3><p>Use the sample header. Each row pairs six pre-entry descriptors with the subsequent total return in decimals. Minimum 12 consecutive months and 10 stocks per month. Plain UTF-8 CSV, no quotes, up to 300,000 rows. Files stay in your browser.</p><input type="file" id="upload" accept=".csv"><p class="err"></p>')
 on('#template',()=>csv([header,...demo],'atlas-sample'));on('#demo',()=>{rows=demo;set();calculate();dialog.close()})
 $('#upload').onchange=async e=>{const old=rows;try{const f=e.target.files[0];if(!f)return;if(f.size>50000000)throw Error('Maximum 50 MB.');rows=readCSV(await f.text());set();if(!calculate())throw Error($('#error').textContent);dialog.close()}catch(e){rows=old;set(cfg);calculate();$('.err').textContent=e.message}}
})
function store(){localStorage.setItem('atlas-v1',JSON.stringify(stash));$('#number').textContent=stash.length}
on('#save',()=>{stash.unshift({config:cfg,label:name+' · '+$('#dataset').textContent,desc:cfg.size+' / '+cfg.top+'% / '+cfg.cost+' bps / '+result.path.length+'m / CAGR '+pct(result.cagr)});stash=stash.slice(0,75);store();toast('Run saved in this browser')})
function list(candidates,history=false){
 candidates.forEach((v,i)=>{const row=document.createElement('div'),t=document.createElement('span');row.className='row';t.textContent=v.label;let p=document.createElement('p');p.textContent=v.config.formula+' · '+v.desc;t.append(p);row.append(t,btn('Run',()=>{set(v.config);dialog.close();if(!calculate())$('#error').scrollIntoView()}));if(history)row.append(btn('Delete',()=>{stash.splice(i,1);store();$('#journal').click()}));body.append(row)})
}
on('#journal',()=>{modal('Experiments','<p>'+(stash.length?'Replays use the currently loaded panel. Only summaries and parameters are saved on this device.':'Save a run to compare settings here.')+'</p>');list(stash,true)})
on('#queue',()=>{modal('Research queue','<p>Local examples below. To review proposals from the private runner, import its JSON report. Runs use the currently loaded panel.</p><input type="file" id="report" accept=".json"><p class="err"></p>')
 const show=items=>list(items.map(x=>({config:{...cfg,formula:x.formula},label:x.hypothesis,desc:'Exploratory'})))
 show([{formula:'quality + revision',hypothesis:'Do upgrades work better with higher quality?'},{formula:'momentum + lowvol',hypothesis:'Does low volatility improve trend selection?'}])
 $('#report').onchange=async e=>{try{let items=JSON.parse(await e.target.files[0].text()).candidates;if(!Array.isArray(items)||!items.length||items.length>10)throw Error('Invalid report.');items.forEach(i=>{parse(i.formula);if(typeof i.hypothesis!=='string')throw Error('Invalid hypothesis')});body.innerHTML='<p>Imported proposals · results will be recalculated.</p>';show(items)}catch(e){$('.err').textContent=e.message}}
})
on('#methods',()=>modal('Research methodology','<h3>Scores and timing</h3><p>Use monthly cross-sectional z-scores. Higher descriptors mean stronger 12–1 momentum, profitability, earnings yield, forecast upgrades, lower volatility or stronger short-term reversal. Demo descriptors are simulated directly. CSV providers must guarantee point-in-time availability and include delisting returns.</p><h3>Portfolio</h3><p>Each month, equal-weight the highest scores rounded up, breaking ties by ID. The benchmark holds all eligible names equally. Each charges fees on buys plus sells vs. drifted weights, including entry and excluding final liquidation. Unheld names have zero weight.</p><h3>Diagnostics</h3><p>Sharpe uses monthly arithmetic returns and sample volatility, scaled by √12. IC is the monthly Spearman correlation with the holding return. ICIR is mean IC divided by its sample deviation, excluding undefined months. Q5 holds the highest scores. Lookbacks restart from cash.</p><p>Every browser run is exploratory. There is no locked test set, tax, market impact, or live trading in this interface.</p>'))
store();set();calculate()
