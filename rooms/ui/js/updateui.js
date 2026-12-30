// Woodshed looks for a new version as it opens and offers it at once, while it downloads. What is waiting is also installed when Woodshed closes.
import {h} from './util.js';
import {modal,toast} from './ui.js';
import {E} from './engine.js';
import * as H from './host.js';
let found=null,asked=null,looking=false,last=0,auto=true;
const install=guard=>guard(async()=>{toast('Updating. Woodshed will open again in a moment.',60000);try{await H.clearAutosave();await window.host.runUpdate()}catch(e){toast('The update could not start: '+e.message.replace(/^.*Error: /,''))}});
/** Shows how far the download is, and installs as soon as it is complete. */
function fetching(guard){const p=h('p'),d=modal('Updating Woodshed',h('div',p),[{t:'Cancel'}]);const t=setInterval(async()=>{const s=await window.host.updateState();if(!d.isConnected)return clearInterval(t);
  if(s.state==='ready'){clearInterval(t);d.close();found=await window.host.lookForUpdate();if(found)install(guard)}else if(['downloading','checking'].includes(s.state))p.textContent=says(s);else{clearInterval(t);d.close();toast('The download did not finish. Check your internet connection. Woodshed tries again later.',6000)}},400)}
function offer(guard){const u=found;if(!u)return;asked=u.version;
  modal('Woodshed '+u.version+' is available',h('div',u.notes.length?h('ul',u.notes.map(n=>h('li',n))):null,h('p','Woodshed will close, update itself and open again. Your projects and plugins stay as they are.'+(auto?' If you choose Later, it installs when you close Woodshed.':''))),[{t:'Later'},{t:'Update now',primary:true,f:()=>setTimeout(()=>u.loading?fetching(guard):install(guard))}])}
async function look(guard){if(looking||E.playing||E.recording||Date.now()-last<20000)return;looking=true;last=Date.now();try{found=await window.host.lookForUpdate();let s=await window.host.updateState();for(let i=0;!found&&s.state==='checking'&&i<100;i++){await new Promise(r=>setTimeout(r,300));s=await window.host.updateState()}auto=s.auto;found??=s.state==='ready'?await window.host.lookForUpdate():s.state==='downloading'?{version:s.version,notes:s.notes||[],loading:true}:null}catch{found=null}looking=false;
  const s=document.querySelector('.upd');s.replaceChildren(...found?[h('button.updb',{title:'Install Woodshed '+found.version+' now',onclick:()=>offer(guard)},'Update')]:[]);
  if(!found||asked===found.version||E.playing||E.recording)return;// Any other open window comes first, except the welcome window: before starting on a song is the best time to update.
  if([...document.querySelectorAll('.scrim')].every(d=>d.textContent.includes('Welcome to Woodshed')))offer(guard)}
export function initUpdates(guard){if(!window.host?.lookForUpdate)return;setTimeout(()=>look(guard),1500);setInterval(()=>look(guard),60000);addEventListener('focus',()=>setTimeout(()=>look(guard),500));
  // A download waits while a song plays or records.
  let held=false;setInterval(()=>{const b=!!(E.playing||E.recording);if(b!==held)window.host.holdUpdates(held=b)},300);
  const v=window.host.version,was=localStorage.getItem('ws-version');localStorage.setItem('ws-version',v);if(was&&was!==v)setTimeout(()=>toast('Woodshed was updated to version '+v+'.',5000),2500)}
const says=s=>({off:'Woodshed '+window.host.version+'. Online updates are not set up in this copy.',idle:'',checking:'Looking for a new version…',current:'Woodshed '+window.host.version+' is the newest version.',downloading:'Downloading Woodshed '+s.version+(s.total?', '+Math.floor(100*s.done/s.total)+'%':''),ready:'Woodshed '+s.version+' is ready. '+(s.auto?'It installs when you close Woodshed.':'Click Update at the top to install it.'),manual:'Woodshed '+s.version+' is out. Download it from github.com/RainbowSupport/woodshed/releases to update.',failed:'Could not look for updates. Check your internet connection. Woodshed tries again later.'})[s.state]||'';
/** The update choices in Settings. */
export function updateGroup(){if(!window.host?.updateState)return[];const p=h('p.hint'),c=h('input',{type:'checkbox',onchange:e=>show({auto:e.target.checked})}),b=h('button.pb',{onclick:()=>show({check:true})},'Check now');
  const show=async o=>{const s=await window.host.updateState(o);auto=c.checked=s.auto;p.textContent=says(s);b.disabled=['off','checking','downloading'].includes(s.state)};show();let seen=false;const t=setInterval(()=>{if(p.isConnected){seen=true;show()}else if(seen)clearInterval(t)},700);
  return[h('h3','Updates'),h('label.ck',c,'Install updates automatically'),h('div',b),p]}
