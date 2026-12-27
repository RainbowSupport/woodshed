// Share of one processor core used by each busy thread of the installed app, with plugins on live tracks.
import {chromium} from 'playwright-core';import {spawnSync,spawn} from 'child_process';
const [,,exe,dirs]=process.argv,ch=spawn(exe,['--remote-debugging-port=9333'],{stdio:'ignore',env:{...process.env,WOODSHED_PROFILE:process.env.RUNNER_TEMP+'\\pf'+Date.now(),WOODSHED_VST_DIRS:dirs}});
let br,w;for(let i=0;i<40&&!w;i++){await new Promise(r=>setTimeout(r,500));try{br??=await chromium.connectOverCDP('http://127.0.0.1:9333',{timeout:5000});w=br.contexts()[0].pages()[0]}catch(e){if(i===39)console.log(e.message)}}console.log('attached',!!w);w.setDefaultTimeout(30000);
await w.waitForFunction(()=>window.ws&&!document.querySelector('#splash'));
console.log(await w.evaluate(async()=>{for(let i=0;i<200&&(ws.plugins.scanning||!ws.plugins.on);i++)await new Promise(r=>setTimeout(r,100));await ws.E.ctx.resume();return [host.version,ws.plugins.list.map(p=>p.name).join('/'),ws.E.ctx.sampleRate,ws.E.ctx.baseLatency,ws.E.ctx.state].join(' ')}));
const root=ch.pid,ps=`$all=Get-CimInstance Win32_Process|Select ProcessId,ParentProcessId,Name,CommandLine;$ids=@(${root});$i=0;while($i -lt $ids.Count){$ids+=@($all|?{$_.ParentProcessId -eq $ids[$i]}|%{$_.ProcessId});$i++}
function snap{$h=@{};foreach($d in $ids){$p=Get-Process -Id $d -EA 0;foreach($t in $p.Threads){try{$h["$($p.Name)/$d/$($t.Id)"]=$t.TotalProcessorTime.TotalMilliseconds}catch{}}};$h}
$A=snap;$s=[Diagnostics.Stopwatch]::StartNew();Start-Sleep 5;$B=snap;$e=$s.Elapsed.TotalMilliseconds
($B.Keys|%{[pscustomobject]@{k=$_;v=100*($B[$_]-$A[$_])/$e}}|Sort v -Descending|Select -First 6|%{"$($_.k -replace '/\\d+/',' ') $([Math]::Round($_.v))%"}) -join ', '`;
const meas=async n=>{await w.waitForTimeout(1500);const r=spawnSync('powershell',['-NoProfile','-Command',ps],{encoding:'utf8'});console.log(n.padEnd(26),r.stdout.trim(),r.stderr.slice(0,200))};
const hi=await w.evaluate(()=>ws.PATCHES.find(q=>q.name==='Modern High Gain').id);
const set=(k,n)=>w.evaluate(async([hi,k,n])=>{const {emit}=await import('/js/util.js');ws.S.p.tracks.length=0;for(let i=0;i<k;i++){const t=ws.newTrack('inst','vst:'+ws.plugins.list.find(p=>p.name==='mda Piano').uid,{});for(let j=0;j<n;j++)t.fx.push(ws.vstFx(ws.plugins.list.find(p=>p.name==='mda Detune')));ws.S.p.tracks.push(t)}emit('change');await new Promise(r=>setTimeout(r,3000))},[hi,k,n]);
// Plugin instruments never rest, so this shows the cost of handing blocks over and nothing else.
await meas('nothing');await set(1,0);await meas('1 plugin');await set(1,2);await meas('3 plugins, one track');await set(3,0);await meas('3 plugins, 3 tracks');
ch.kill();process.exit();
