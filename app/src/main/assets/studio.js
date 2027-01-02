/* DYNA STUDIO editor core. Roblox Lua is edited as Luau source; execution requires a Luau runtime. */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={objects:[],scripts:[],selected:-1,activeScript:-1,scene:null,camera:null,renderer:null,raf:0,drag:false,lastX:0,lastY:0,yaw:.7,pitch:.8,distance:32,target:[0,1,0],dirty:false,tool:'move',gizmo:null,gizmoAxis:-1,gizmoStart:0,gizmoOrigin:null};
const starter=[{name:'Baseplate',className:'Part',position:[0,-.5,0],size:[40,1,40],color:'#788493',anchored:true},{name:'SpawnLocation',className:'SpawnLocation',position:[0,.12,0],size:[6,.25,6],color:'#35b5a2',anchored:true},{name:'DYNA Tower',className:'Part',position:[0,3,-7],size:[3,6,3],color:'#f5ca28',anchored:true},{name:'Tree',className:'Part',position:[-7,1.8,-5],size:[2,3.6,2],color:'#398b60',anchored:true}];
function isMobile(){return window.matchMedia('(max-width:900px)').matches}
function mount(){
 const host=document.getElementById('hubExtra');if(!host)return;
 if(state.renderer){try{state.renderer.dispose();}catch(_){}state.renderer=null;}
 host.innerHTML='<section id="dwStudio"><div class="ds-top"><div class="ds-brand">DYNA<em> STUDIO</em></div><button id="dsImport">⇧ Import Roblox place</button><input id="dsFile" class="ds-file" type="file" accept=".rbxlx,.xml,.lua,.luau,.txt"><button id="dsAdd">＋ Part</button><button id="dsFocus" title="Frame selected object">◎ Focus</button><button id="dsMove" class="ds-tool active" title="Move (W)">↔ Move</button><button id="dsRotate" class="ds-tool" title="Rotate (E)">⟳ Rotate</button><button id="dsScale" class="ds-tool" title="Scale (R)">⤢ Scale</button><button id="dsAddScript">＋ Script</button><button id="dsDuplicate">Duplicate</button><button id="dsUndo">↶ Undo</button><button id="dsRedo">↷ Redo</button><select id="dsSnap" title="Grid snap" style="background:#091321;color:#eef4ff;border:1px solid #35516f;border-radius:9px;padding:8px"><option value="0">Free move</option><option value="0.5" selected>Snap 0.5</option><option value="1">Snap 1</option><option value="2">Snap 2</option></select><button id="dsSave" class="primary">Save project</button><button id="dsOpenProject">Open .dyna</button><input id="dsProjectFile" class="ds-file" type="file" accept=".dyna,.json"><button id="dsExport">Export .rbxlx</button><button id="dsAiToggle" class="ds-ai-button">✦ AI Builder</button><button id="dsPublishToggle" class="ds-ai-button">↗ Publish to DYNAWAVE</button><button id="dsDashboardToggle" class="ds-ai-button">▦ Creator Dashboard</button></div><div class="ds-status" id="dsStatus">Ready · New DYNA project · Import a .rbxlx file from Roblox Studio</div><section id="dsCreatorDashboard" hidden style="margin:12px 0 18px;padding:16px;border:1px solid #6ac9e955;border-radius:16px;background:#111c2c"><div style="font-size:12px;font-weight:900;letter-spacing:1.5px;color:#f5ca28">CREATOR DASHBOARD</div><div id="dsDashboardStats" style="margin:10px 0;color:#d9e7f5;font-size:12px">Loading your creator stats…</div><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="dsDashboardName" maxlength="40" placeholder="Project name" style="flex:1;min-width:160px"><button id="dsDashboardSave" class="primary">Save to dashboard</button></div><div id="dsDashboardProjects" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:9px;margin-top:12px"></div></section><section id="dsGameJam" style="margin:14px 0 18px;padding:18px;border:1px solid #e8bd3b66;border-radius:16px;background:linear-gradient(120deg,#1d2b40,#172235);display:flex;flex-wrap:wrap;align-items:center;gap:12px"><div style="flex:1;min-width:190px"><div style="font-size:10px;font-weight:900;letter-spacing:2px;color:#f5ca28">DYNAWAVE COMMUNITY EVENT</div><h3 style="margin:7px 0;font-size:21px;color:#fff">🎮 GAME JAM</h3><p style="margin:0;color:#b9c7d9;font-size:12px;line-height:1.5">Create your game in DYNA STUDIO, then join the live Game Jam lobby. Joining requires DYNAWAVE 1.0.5 or newer.</p><div id="dsJamStatus" style="font-size:12px;color:#b9c7d9;margin-top:10px">Not in the Game Jam yet.</div><div id="dsJamPlayers" style="font-size:11px;color:#9eafc5;margin-top:5px">Participants: 0</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="dsJamJoin" class="primary" style="width:auto;min-width:135px">Join Game Jam ↗</button><button id="dsJamLeave" style="display:none;background:#35445a;color:#fff">Leave</button></div></section><div id="dsAiPanel" class="ds-ai-panel" hidden><div class="ds-ai-title">✦ DYNA AI BUILDER <span>GLM-4.7 FLASH</span></div><textarea id="dsAiPrompt" rows="2" maxlength="1200" placeholder="Describe what you want to build… e.g. Create a modern two-storey gaming house with a driveway and garden."></textarea><div class="ds-ai-actions"><span id="dsAiHint">AI-generated parts are added to your current scene.</span><button id="dsAiBuild" class="primary">Build in 3D</button></div></div><div id="dsPublishPanel" class="ds-ai-panel" hidden><div class="ds-ai-title">↗ PUBLISH TO DYNAWAVE <span>COMMUNITY DISCOVER</span></div><input id="dsPublishName" maxlength="40" placeholder="Game name"><textarea id="dsPublishDescription" rows="2" maxlength="600" placeholder="Describe your game for DYNAWAVE players…"></textarea><input id="dsPublishCreator" maxlength="24" placeholder="Creator name"><label class="ds-help">Thumbnail image (optional — if empty, DYNA STUDIO captures the current 3D viewport)<input id="dsPublishThumbnail" type="file" accept="image/png,image/jpeg,image/webp"></label><img id="dsPublishPreview" alt="Game thumbnail preview" hidden style="max-width:220px;max-height:120px;object-fit:cover;border-radius:10px"><div class="ds-ai-actions"><span id="dsPublishHint">Your name, description and thumbnail will appear in DYNAWAVE Discover.</span><button id="dsPublishNow" class="primary">Publish experience</button></div></div><div class="ds-layout"><aside class="ds-side left"><div class="ds-heading">EXPLORER</div><div class="ds-tree" id="dsTree"></div><div class="ds-help">Select an object to edit its properties. Imported Roblox meshes are represented with editable placeholder geometry where full mesh data is unavailable.</div></aside><div class="ds-viewport"><div class="ds-viewlabel">3D VIEWPORT · DYNA ENGINE</div><canvas id="dsCanvas"></canvas><div class="ds-viewhint">Drag: orbit · Shift + drag: move selected · Scroll: zoom · Click: select</div></div><aside class="ds-side right"><div class="ds-heading">PROPERTIES</div><div class="ds-inspector" id="dsInspector"><div class="ds-help">Select an object to inspect it.</div></div></aside></div><div class="ds-bottom"><div class="ds-tabs"><button class="active" data-tab="scripts">SCRIPT EDITOR · LUAU</button><button data-tab="output">OUTPUT</button></div><div id="dsScriptPane"><select id="dsScriptSelect" style="max-width:260px;margin-bottom:8px;background:#091321;color:#eef4ff;border:1px solid #334d69;padding:8px;border-radius:8px"></select><textarea id="dsCode" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="-- Select or create a Script to edit Luau code"></textarea><div class="ds-help">Luau source editor. Script text is preserved on import/export. DYNA STUDIO does not execute Roblox server/client APIs; use Roblox Studio to run scripts that depend on the Roblox engine.</div></div><div id="dsOutput" class="ds-help" hidden>Output is clear. Import warnings and project actions appear here.</div></div></section>';
 document.getElementById('dsImport').onclick=()=>document.getElementById('dsFile').click();
 document.getElementById('dsJamJoin').onclick=joinGameJam;
 document.getElementById('dsJamLeave').onclick=leaveGameJam;
 document.getElementById('dsFile').onchange=importFile;
 document.getElementById('dsFocus').onclick=focusSelected;['move','rotate','scale'].forEach(t=>document.getElementById('ds'+t[0].toUpperCase()+t.slice(1)).onclick=()=>setTool(t));
 document.getElementById('dsAdd').onclick=()=>{state.objects.push({name:'Part '+(state.objects.length+1),className:'Part',position:[0,1,0],size:[2,2,2],color:'#4c9be8',anchored:true});state.selected=state.objects.length-1;changed();};
 document.getElementById('dsDuplicate').onclick=duplicateSelected;
 document.getElementById('dsUndo').onclick=()=>restoreHistory(history.index-1);
 document.getElementById('dsRedo').onclick=()=>restoreHistory(history.index+1);
 document.getElementById('dsAddScript').onclick=()=>{state.scripts.push({name:'Script '+(state.scripts.length+1),className:'Script',source:'-- New Luau script\nprint("Hello from DYNA STUDIO")'});state.activeScript=state.scripts.length-1;renderScripts();recordHistory();setStatus('New Luau script created.');};
 document.getElementById('dsSave').onclick=saveProject;
 document.getElementById('dsOpenProject').onclick=()=>document.getElementById('dsProjectFile').click();
 document.getElementById('dsProjectFile').onchange=openProject;
 document.getElementById('dsExport').onclick=exportPlace;
 document.getElementById('dsAiToggle').onclick=()=>{const p=document.getElementById('dsAiPanel');p.hidden=!p.hidden;if(!p.hidden)document.getElementById('dsAiPrompt').focus();};
 document.getElementById('dsAiBuild').onclick=requestAiBuild;
 document.getElementById('dsPublishToggle').onclick=()=>{const p=document.getElementById('dsPublishPanel');p.hidden=!p.hidden;if(!p.hidden)document.getElementById('dsPublishName').focus();};
 document.getElementById('dsPublishThumbnail').onchange=previewPublishThumbnail;
 document.getElementById('dsPublishNow').onclick=publishToDynaWave;
 document.getElementById('dsDashboardToggle').onclick=()=>{const p=document.getElementById('dsCreatorDashboard');p.hidden=!p.hidden;if(!p.hidden)refreshCreatorDashboard();};
 document.getElementById('dsDashboardSave').onclick=saveDashboardProject;
 document.querySelectorAll('#dwStudio [data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('#dwStudio [data-tab]').forEach(x=>x.classList.toggle('active',x===b));document.getElementById('dsScriptPane').hidden=b.dataset.tab!=='scripts';document.getElementById('dsOutput').hidden=b.dataset.tab!=='output';});
 document.getElementById('dsCode').addEventListener('input',()=>{const s=state.scripts[state.activeScript];if(s){s.source=document.getElementById('dsCode').value;state.dirty=true;try{localStorage.setItem('dynastudio.autosave',snapshot())}catch(_){}setStatus('Unsaved script changes');}});
 if(!state.initialized){let restored=false;try{const saved=JSON.parse(localStorage.getItem('dynastudio.autosave')||'null');if(saved&&Array.isArray(saved.objects)&&Array.isArray(saved.scripts)){state.objects=saved.objects;state.scripts=saved.scripts;state.selected=Number.isInteger(saved.selected)?saved.selected:-1;state.activeScript=Number.isInteger(saved.activeScript)?saved.activeScript:-1;state.dirty=true;restored=true;}}catch(_){}if(!restored){state.objects=starter.map(x=>({...x,position:[...x.position],size:[...x.size],rotation:[0,0,0]}));state.scripts=[];state.selected=-1;state.activeScript=-1;}state.initialized=true;}state.objects.forEach(o=>{if(!Array.isArray(o.rotation))o.rotation=[0,0,0]});renderTree();renderScripts();init3d();recordHistory();setStatus(state.dirty?'Recovered your autosaved scene.':'Ready · Starter scene loaded. Import a Roblox .rbxlx place to begin.');
}

const GAME_JAM_MIN_VERSION='1.0.5';
let gameJamSocket=null;
function setGameJamStatus(message){const el=document.getElementById('dsJamStatus');if(el)el.textContent=message;}
function renderGameJamPlayers(players){const count=document.getElementById('dsJamPlayers');if(!count)return;const list=Array.isArray(players)?players:[];count.textContent='Participants: '+list.length+(list.length?' · '+list.map(p=>p.name||'Player').join(', '):'');}
function joinGameJam(){
 const join=document.getElementById('dsJamJoin'),leave=document.getElementById('dsJamLeave');
 if(!window.io){setGameJamStatus('Multiplayer connection is unavailable. Update DYNAWAVE and try again.');return;}
 if(gameJamSocket&&gameJamSocket.connected){gameJamSocket.emit('game:join',{gameId:'gamejam',playerName:localStorage.getItem('dwUser')||'Guest',appVersion:GAME_JAM_MIN_VERSION});setGameJamStatus('Connecting to Game Jam…');return;}
 join.disabled=true;join.textContent='Connecting…';setGameJamStatus('Connecting to the DYNAWAVE Game Jam server…');
 gameJamSocket=window.io('https://dynaserver.onrender.com',{transports:['websocket','polling'],reconnection:true,timeout:20000});
 gameJamSocket.on('connect',()=>gameJamSocket.emit('game:join',{gameId:'gamejam',playerName:localStorage.getItem('dwUser')||'Guest',appVersion:GAME_JAM_MIN_VERSION}));
 gameJamSocket.on('game:joined',data=>{setGameJamStatus('✓ You joined the live Game Jam lobby. Start building your entry!');renderGameJamPlayers(data.players);join.disabled=true;join.textContent='Joined ✓';leave.style.display='inline-block';});
 gameJamSocket.on('server:state',data=>renderGameJamPlayers(data.players));
 gameJamSocket.on('player:joined',data=>setGameJamStatus((data.name||'A player')+' joined the Game Jam.'));
 gameJamSocket.on('player:left',data=>setGameJamStatus((data.name||'A player')+' left the Game Jam.'));
 gameJamSocket.on('game:error',message=>{setGameJamStatus(String(message));join.disabled=false;join.textContent='Join Game Jam ↗';leave.style.display='none';});
 gameJamSocket.on('connect_error',()=>{setGameJamStatus('Could not connect. Check your connection and try again.');join.disabled=false;join.textContent='Join Game Jam ↗';});
 gameJamSocket.on('disconnect',()=>{renderGameJamPlayers([]);join.disabled=false;join.textContent='Join Game Jam ↗';leave.style.display='none';});
}
function leaveGameJam(){if(gameJamSocket){if(gameJamSocket.connected)gameJamSocket.emit('game:leave');gameJamSocket.disconnect();gameJamSocket=null;}renderGameJamPlayers([]);setGameJamStatus('You left the Game Jam lobby.');const join=document.getElementById('dsJamJoin'),leave=document.getElementById('dsJamLeave');if(join){join.disabled=false;join.textContent='Join Game Jam ↗';}if(leave)leave.style.display='none';}
async function requestAiBuild(){
 const prompt=document.getElementById('dsAiPrompt').value.trim(),button=document.getElementById('dsAiBuild'),hint=document.getElementById('dsAiHint');
 if(!prompt){hint.textContent='Describe what you want DYNA AI to build.';return;}
 button.disabled=true;button.textContent='Building…';hint.textContent='DYNA AI is planning your 3D scene…';
 try{
  const response=await fetch('https://dynawave-ai-builder.birutegaiduliene.workers.dev/api/ai/build',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,objects:state.objects})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'AI build failed.');
  if(!Array.isArray(data.objects)||!data.objects.length)throw new Error('The AI returned an empty build.');
  const first=state.objects.length;state.objects.push(...data.objects);state.selected=first;changed();
  hint.textContent='Added '+data.objects.length+' parts to your scene. You can edit every part.';
  logOutput('DYNA AI Builder created '+data.objects.length+' editable parts using '+(data.model||'DYNA AI')+'.');
 }catch(error){hint.textContent=error.message;setStatus('AI Builder: '+error.message);}
 finally{button.disabled=false;button.textContent='Build in 3D';}
}
function previewPublishThumbnail(e){
 const file=e.target.files?.[0],preview=document.getElementById('dsPublishPreview');if(!file||!preview)return;
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>2*1024*1024){document.getElementById('dsPublishHint').textContent='Choose a PNG, JPG or WebP image smaller than 2 MB.';e.target.value='';return;}
 const reader=new FileReader();reader.onload=()=>{preview.src=String(reader.result);preview.hidden=false;};reader.readAsDataURL(file);
}
async function makePublishThumbnail(file){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type))throw new Error('Choose a PNG, JPG or WebP thumbnail.');
 if(file.size>8*1024*1024)throw new Error('Thumbnail is too large to process. Choose an image under 8 MB.');
 const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not read the thumbnail.'));reader.readAsDataURL(file);});
 const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('The selected thumbnail is not a valid image.'));img.src=source;});
 const scale=Math.min(1,1280/image.width,720/image.height);
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
 const context=canvas.getContext('2d');if(!context)throw new Error('Could not process the thumbnail.');
 context.drawImage(image,0,0,canvas.width,canvas.height);
 let result=canvas.toDataURL('image/webp',.78);
 if(!result.startsWith('data:image/webp;base64,'))result=canvas.toDataURL('image/jpeg',.78);
 if(result.length>1500000)result=canvas.toDataURL('image/jpeg',.58);
 if(result.length>1800000)throw new Error('Thumbnail is still too large after compression. Choose a simpler image.');
 return result;
}
async function publishToDynaWave(){
 const name=document.getElementById('dsPublishName').value.trim(),description=document.getElementById('dsPublishDescription').value.trim(),creator=document.getElementById('dsPublishCreator').value.trim()||'DYNAWAVE Creator';
 const button=document.getElementById('dsPublishNow'),hint=document.getElementById('dsPublishHint');
 if(!name||!description){hint.textContent='Please enter a game name and description.';return;}
 if(!state.objects.length){hint.textContent='Add at least one 3D object before publishing.';return;}
 button.disabled=true;button.textContent='Publishing…';hint.textContent='Preparing your project and thumbnail…';
 try{
  const file=document.getElementById('dsPublishThumbnail').files?.[0];
  let thumbnail='';
  if(file){thumbnail=await makePublishThumbnail(file);}
  else if(state.renderer?.domElement){try{thumbnail=state.renderer.domElement.toDataURL('image/jpeg',.78);}catch(_){}}
  const project={format:'DYNAWAVE-STUDIO',version:1,objects:state.objects,scripts:state.scripts};
  const response=await fetch('https://dynaserver.onrender.com/api/published-games',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,description,creator,thumbnail,project})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Publishing failed.');
  hint.textContent='Published! “'+data.game.name+'” is now listed in DYNAWAVE Discover.';
  if(window.loadDwCommunityGames)window.loadDwCommunityGames();
  setStatus('Published to DYNAWAVE · '+data.game.name);
  logOutput('Published “'+data.game.name+'” to DYNAWAVE Community Creations.');
 }catch(error){hint.textContent=error.message;setStatus('Publish failed: '+error.message);}
 finally{button.disabled=false;button.textContent='Publish experience';}
}
function setStatus(s){const el=document.getElementById('dsStatus');if(el)el.textContent=s}
const history={items:[],index:-1,restoring:false};
function snapshot(){return JSON.stringify({objects:state.objects,scripts:state.scripts,selected:state.selected,activeScript:state.activeScript})}
function recordHistory(){if(history.restoring)return;const value=snapshot();if(history.items[history.index]===value)return;history.items=history.items.slice(0,history.index+1);history.items.push(value);if(history.items.length>60)history.items.shift();history.index=history.items.length-1;updateHistoryButtons();try{localStorage.setItem('dynastudio.autosave',value)}catch(_){}}
function updateHistoryButtons(){const u=document.getElementById('dsUndo'),r=document.getElementById('dsRedo');if(u)u.disabled=history.index<=0;if(r)r.disabled=history.index<0||history.index>=history.items.length-1}
function restoreHistory(index){if(index<0||index>=history.items.length)return;history.restoring=true;try{const d=JSON.parse(history.items[index]);state.objects=d.objects||[];state.scripts=d.scripts||[];state.selected=d.selected??-1;state.activeScript=d.activeScript??-1;history.index=index;state.dirty=true;renderTree();renderInspector();renderScripts();drawScene();setStatus('History restored · '+state.objects.length+' objects');try{localStorage.setItem('dynastudio.autosave',snapshot())}catch(_){}}finally{history.restoring=false;updateHistoryButtons()}}
function changed(){state.dirty=true;renderTree();renderInspector();drawScene();recordHistory();setStatus('Unsaved changes · '+state.objects.length+' objects · '+state.scripts.length+' scripts')}
function duplicateSelected(){const o=state.objects[state.selected];if(!o)return;const copy=JSON.parse(JSON.stringify(o));copy.name=(o.name||'Part')+' Copy';copy.position=[o.position[0]+2,o.position[1],o.position[2]+2];state.objects.push(copy);state.selected=state.objects.length-1;changed();setStatus('Duplicated '+o.name+'.')}
function renderTree(){const el=document.getElementById('dsTree');if(!el)return;el.innerHTML=state.objects.map((o,i)=>'<button class="'+(i===state.selected?'active':'')+'" data-obj="'+i+'">▧ '+esc(o.name)+' <small style="color:#718ba8"> · '+esc(o.className)+'</small></button>').join('')+(state.scripts.length?'<div class="ds-heading" style="margin-top:14px">SCRIPTS</div>'+state.scripts.map((s,i)=>'<button data-script="'+i+'">▤ '+esc(s.name)+'</button>').join(''):'');el.querySelectorAll('[data-obj]').forEach(b=>b.onclick=()=>{state.selected=+b.dataset.obj;renderTree();renderInspector();});el.querySelectorAll('[data-script]').forEach(b=>b.onclick=()=>{state.activeScript=+b.dataset.script;renderScripts();});}
function renderInspector(){const el=document.getElementById('dsInspector');if(!el)return;const o=state.objects[state.selected];if(!o){el.innerHTML='<div class="ds-help">Select an object to inspect it.</div>';return;}el.innerHTML='<label>Name</label><input id="dsName" value="'+esc(o.name)+'"><label>Class</label><input value="'+esc(o.className)+'" disabled><label>Position · X Y Z</label><div class="ds-xyz">'+o.position.map((v,i)=>'<input data-pos="'+i+'" type="number" step=".1" value="'+v+'">').join('')+'</div><label>Size · X Y Z</label><div class="ds-xyz">'+o.size.map((v,i)=>'<input data-size="'+i+'" type="number" min=".1" step=".1" value="'+v+'">').join('')+'</div><label>Rotation · X Y Z (°)</label><div class="ds-xyz">'+(o.rotation||[0,0,0]).map((v,i)=>'<input data-rot="'+i+'" type="number" step="1" value="'+v+'">').join('')+'</div><label>Color</label><input id="dsColor" type="color" value="'+(o.color||'#999999')+'"><label><input id="dsAnchored" type="checkbox" '+(o.anchored?'checked':'')+' style="width:auto"> Anchored</label><button id="dsDelete" style="margin-top:15px;background:#512a38">Delete object</button>';
 document.getElementById('dsName').onchange=e=>{o.name=e.target.value||'Part';changed()};document.querySelectorAll('#dwStudio [data-pos]').forEach(x=>x.onchange=()=>{o.position[+x.dataset.pos]=+x.value||0;changed()});document.querySelectorAll('#dwStudio [data-size]').forEach(x=>x.onchange=()=>{o.size[+x.dataset.size]=Math.max(.1,+x.value||1);changed()});document.querySelectorAll('#dwStudio [data-rot]').forEach(x=>x.onchange=()=>{o.rotation[+x.dataset.rot]=+x.value||0;changed()});document.getElementById('dsColor').onchange=e=>{o.color=e.target.value;changed()};document.getElementById('dsColor').oninput=e=>{o.color=e.target.value;drawScene()};document.getElementById('dsAnchored').onchange=e=>{o.anchored=e.target.checked;changed()};document.getElementById('dsDelete').onclick=()=>{state.objects.splice(state.selected,1);state.selected=-1;changed()};
}
function renderScripts(){const sel=document.getElementById('dsScriptSelect'),code=document.getElementById('dsCode');if(!sel||!code)return;sel.innerHTML=state.scripts.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+' ('+esc(s.className)+')</option>').join('');if(state.activeScript<0&&state.scripts.length)state.activeScript=0;sel.value=state.activeScript;code.value=state.scripts[state.activeScript]?.source||'';sel.onchange=()=>{state.activeScript=+sel.value;code.value=state.scripts[state.activeScript]?.source||''};}
function parseVec(text,fallback){if(!text)return fallback;const m=text.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g);return m&&m.length>=3?m.slice(0,3).map(Number):fallback}
function parseRotation(item){const cf=item.querySelector('CoordinateFrame, CFrame');if(!cf)return [0,0,0];const n=k=>{const el=cf.querySelector(k);return el?Number(el.textContent)||0:0};const r00=n('R00'),r01=n('R01'),r02=n('R02'),r11=n('R11'),r12=n('R12'),r21=n('R21'),r22=n('R22');const y=Math.asin(Math.max(-1,Math.min(1,r02))),cy=Math.cos(y);let x,z;if(Math.abs(cy)>1e-6){x=Math.atan2(-r12,r22);z=Math.atan2(-r01,r00)}else{x=Math.atan2(r21,r11);z=0}return [x,y,z].map(v=>v*180/Math.PI)}
function prop(item,name){const p=item.querySelector(':scope > Properties > *[name="'+name+'"]');return p?.textContent?.trim()||''}
function importFile(e){
 const file=e.target.files?.[0];if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const raw=String(reader.result||'');
   if(/\.(lua|luau|txt)$/i.test(file.name)){
    state.scripts.push({name:file.name.replace(/\.[^.]+$/,''),className:'Script',source:raw});
    state.activeScript=state.scripts.length-1;renderTree();renderScripts();recordHistory();
    state.dirty=true;setStatus('Imported Luau source · '+file.name);logOutput('Imported standalone Luau source file. Roblox engine APIs are not executed inside DYNA STUDIO.');return;
   }
   const xml=new DOMParser().parseFromString(raw,'application/xml');
   if(xml.querySelector('parsererror'))throw Error('This is not a valid Roblox XML place (.rbxlx).');
   const items=[...xml.querySelectorAll('Item')],objects=[],scripts=[];
   for(const item of items){
    const cls=item.getAttribute('class')||'',name=prop(item,'Name')||cls;
    if(/^(Part|MeshPart|UnionOperation|WedgePart|CornerWedgePart|SpawnLocation|TrussPart)$/.test(cls)){
     const size=parseVec(prop(item,'size'),[2,2,2]),cf=prop(item,'CFrame')||prop(item,'CoordinateFrame');
     const pos=parseVec(prop(item,'Position')||cf,[0,1,0]);
     let color='#8da6bf';const c=item.querySelector('Properties Color3');
     if(c){const v=parseVec(c.textContent,[.5,.5,.5]);color='#'+v.map(n=>Math.max(0,Math.min(255,Math.round(n*255))).toString(16).padStart(2,'0')).join('');}
     objects.push({name,className:cls,position:pos,size,color,rotation:parseRotation(item),anchored:prop(item,'Anchored')!=='false'});
    }
    if(/^(Script|LocalScript|ModuleScript)$/.test(cls)){
     const src=prop(item,'Source');scripts.push({name,className:cls,source:src||'-- Source not available in this place export'});
    }
   }
   if(!objects.length)throw Error('No supported BasePart objects were found in this .rbxlx file.');
   state.objects=objects;state.scripts=scripts;state.selected=0;state.activeScript=scripts.length?0:-1;
   changed();renderScripts();setStatus('Imported '+file.name+' · '+objects.length+' parts · '+scripts.length+' scripts. Meshes use placeholder geometry.');
   logOutput('Imported '+file.name+'. Imported supported parts and accessible script source. Unsupported Roblox services/assets are not executed.');
  }catch(err){setStatus('Import failed: '+err.message);logOutput('Import failed: '+err.message);}
  finally{e.target.value='';}
 };
 reader.readAsText(file);
}
function openProject(e){
 const file=e.target.files?.[0];if(!file)return;
 const reader=new FileReader();
 reader.onload=()=>{
  try{
   const data=JSON.parse(String(reader.result||''));
   if(data.format!=='DYNAWAVE-STUDIO'||!Array.isArray(data.objects)||!Array.isArray(data.scripts))throw Error('Not a valid DYNA STUDIO project.');
   state.objects=data.objects;state.scripts=data.scripts;state.selected=state.objects.length?0:-1;state.activeScript=state.scripts.length?0:-1;
   state.dirty=false;changed();state.dirty=false;renderScripts();
   setStatus('Opened '+file.name+' · '+state.objects.length+' objects · '+state.scripts.length+' scripts.');
   logOutput('Project loaded successfully.');
  }catch(err){setStatus('Open failed: '+err.message);logOutput('Open failed: '+err.message);}
  finally{e.target.value='';}
 };
 reader.readAsText(file);
}
function logOutput(msg){const o=document.getElementById('dsOutput');if(o){o.hidden=false;o.textContent=msg;document.querySelector('#dwStudio [data-tab="output"]').click()}}
function getDashboardProjects(){
 try{const value=JSON.parse(localStorage.getItem('dynastudio.dashboardProjects')||'[]');return Array.isArray(value)?value:[];}catch(_){return [];}
}
function renderCreatorDashboard(publishedCount){
 const stats=document.getElementById('dsDashboardStats'),target=document.getElementById('dsDashboardProjects');
 if(!stats||!target)return;
 const projects=getDashboardProjects();
 stats.textContent=state.objects.length+' parts · '+state.scripts.length+' scripts · '+projects.length+' saved project'+(projects.length===1?'':'s')+' · '+(publishedCount===null?'published count unavailable':publishedCount+' published experience'+(publishedCount===1?'':'s'));
 target.replaceChildren();
 if(!projects.length){const empty=document.createElement('div');empty.className='ds-help';empty.textContent='No dashboard projects yet. Save your current scene here to keep it on this device.';target.append(empty);return;}
 projects.forEach(project=>{
  const card=document.createElement('article');card.style.cssText='padding:12px;border:1px solid #ffffff20;border-radius:12px;background:#1a293c;min-width:0';
  const title=document.createElement('b');title.textContent=project.name||'Untitled project';title.style.cssText='display:block;overflow-wrap:anywhere;color:#fff;font-size:13px';
  const meta=document.createElement('div');meta.className='ds-help';meta.textContent=(project.project?.objects?.length||0)+' parts · '+(project.project?.scripts?.length||0)+' scripts · '+(project.savedAt?new Date(project.savedAt).toLocaleDateString():'saved locally');
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:9px';
  const open=document.createElement('button');open.textContent='OPEN';open.style.cssText='padding:8px 10px;background:#f5ca28;color:#111';open.onclick=()=>openDashboardProject(project.id);
  const exportButton=document.createElement('button');exportButton.textContent='EXPORT';exportButton.style.cssText='padding:8px 10px;background:#35445a;color:#fff';exportButton.onclick=()=>download(new Blob([JSON.stringify(project.project,null,2)],{type:'application/json'}),(String(project.name||'dynawave-project').replace(/[^a-z0-9-_]+/gi,'-')||'dynawave-project')+'.dyna');
  const remove=document.createElement('button');remove.textContent='DELETE';remove.style.cssText='padding:8px 10px;background:#512c38;color:#fff';remove.onclick=()=>deleteDashboardProject(project.id);
  actions.append(open,exportButton,remove);card.append(title,meta,actions);target.append(card);
 });
}
async function refreshCreatorDashboard(){
 renderCreatorDashboard(null);
 try{
  const response=await fetch('https://dynaserver.onrender.com/api/published-games',{cache:'no-store'});
  if(!response.ok)throw new Error('Published count unavailable');
  const data=await response.json();renderCreatorDashboard(Array.isArray(data.games)?data.games.length:0);
 }catch(_){renderCreatorDashboard(null);}
}
function saveDashboardProject(){
 const name=(document.getElementById('dsDashboardName').value||'').trim()||'My DYNA Project';
 const project={format:'DYNAWAVE-STUDIO',version:1,objects:state.objects,scripts:state.scripts};
 const projects=getDashboardProjects();
 projects.unshift({id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:name.slice(0,40),savedAt:new Date().toISOString(),project:JSON.parse(JSON.stringify(project))});
 try{
  localStorage.setItem('dynastudio.dashboardProjects',JSON.stringify(projects.slice(0,12)));
  localStorage.setItem('dynastudio.autosave',snapshot());
  state.dirty=false;setStatus('Saved to Creator Dashboard on this device.');renderCreatorDashboard(null);
 }catch(_){setStatus('Could not save to Creator Dashboard. Device storage may be full.');}
}
function openDashboardProject(id){
 const project=getDashboardProjects().find(item=>item.id===id);
 if(!project||!project.project||!Array.isArray(project.project.objects)||!Array.isArray(project.project.scripts)){setStatus('This dashboard project is invalid or unavailable.');return;}
 state.objects=project.project.objects.map(o=>({...o,position:[...o.position],size:[...o.size],rotation:Array.isArray(o.rotation)?[...o.rotation]:[0,0,0]}));
 state.scripts=project.project.scripts.map(o=>({...o}));
 state.selected=-1;state.activeScript=state.scripts.length?0:-1;state.dirty=true;
 renderTree();renderScripts();drawScene();recordHistory();
 try{localStorage.setItem('dynastudio.autosave',snapshot());}catch(_){}
 setStatus('Opened '+project.name+' from Creator Dashboard.');logOutput('Opened dashboard project: '+project.name);
}
function deleteDashboardProject(id){
 const projects=getDashboardProjects().filter(item=>item.id!==id);
 try{localStorage.setItem('dynastudio.dashboardProjects',JSON.stringify(projects));renderCreatorDashboard(null);}catch(_){setStatus('Could not update Creator Dashboard storage.');}
}
function saveProject(){const data={format:'DYNAWAVE-STUDIO',version:1,objects:state.objects,scripts:state.scripts};download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'dynawave-project.dyna');state.dirty=false;setStatus('Project saved as dynawave-project.dyna');}
function exportPlace(){const items=state.objects.map((o,i)=>{const r=(o.rotation||[0,0,0]).map(v=>v*Math.PI/180),cx=Math.cos(r[0]),sx=Math.sin(r[0]),cy=Math.cos(r[1]),sy=Math.sin(r[1]),cz=Math.cos(r[2]),sz=Math.sin(r[2]),m=[cy*cz,-cy*sz,sy,sx*sy*cz+cx*sz,-sx*sy*sz+cx*cz,-sx*cy,-cx*sy*cz+sx*sz,cx*sy*sz+sx*cz,cx*cy];return '<Item class="Part" referent="RBX'+i+'"><Properties><string name="Name">'+xmlEsc(o.name)+'</string><bool name="Anchored">'+(o.anchored?'true':'false')+'</bool><CoordinateFrame name="CFrame"><X>'+o.position[0]+'</X><Y>'+o.position[1]+'</Y><Z>'+o.position[2]+'</Z><R00>'+m[0]+'</R00><R01>'+m[1]+'</R01><R02>'+m[2]+'</R02><R10>'+m[3]+'</R10><R11>'+m[4]+'</R11><R12>'+m[5]+'</R12><R20>'+m[6]+'</R20><R21>'+m[7]+'</R21><R22>'+m[8]+'</R22></CoordinateFrame><Vector3 name="size"><X>'+o.size[0]+'</X><Y>'+o.size[1]+'</Y><Z>'+o.size[2]+'</Z></Vector3></Properties></Item>'}).join('');const scripts=state.scripts.map((s,i)=>'<Item class="'+(s.className==='LocalScript'?'LocalScript':s.className==='ModuleScript'?'ModuleScript':'Script')+'" referent="RBS'+i+'"><Properties><string name="Name">'+xmlEsc(s.name)+'</string><ProtectedString name="Source"><![CDATA['+String(s.source||'').replace(/]]>/g,']]]]><![CDATA[>')+']]></ProtectedString></Properties></Item>').join('');download(new Blob(['<?xml version="1.0" encoding="utf-8"?><roblox version="4">'+items+scripts+'</roblox>'],{type:'application/xml'}),'dynawave-place.rbxlx');setStatus('Exported editable place XML. Open it in Roblox Studio to inspect/continue; unsupported assets are not included.');}
function xmlEsc(s){return String(s??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]))}
function download(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function init3d(){const canvas=document.getElementById('dsCanvas');if(!canvas||!window.THREE)return;try{state.scene=new THREE.Scene();state.scene.background=new THREE.Color(0x91c5f0);state.scene.fog=new THREE.Fog(0x91c5f0,65,150);state.camera=new THREE.PerspectiveCamera(55,1,.1,300);state.renderer=new THREE.WebGLRenderer({canvas,antialias:true});state.renderer.setPixelRatio(Math.min(devicePixelRatio,2));state.renderer.shadowMap.enabled=true;state.scene.add(new THREE.HemisphereLight(0xb9dcff,0x26374a,2));const light=new THREE.DirectionalLight(0xffffff,2.1);light.position.set(12,24,10);light.castShadow=true;state.scene.add(light);const grid=new THREE.GridHelper(100,100,0x8d9aa8,0x65788b);grid.position.y=-.02;state.scene.add(grid);canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);window.addEventListener('pointerup',()=>{if(state.drag&&(state.objectDrag||state.gizmoDrag)&&state.moved){state.dirty=true;recordHistory();setStatus('Updated '+(state.objects[state.selected]?.name||'object')+' · '+state.tool+'.')}state.drag=false;state.objectDrag=false;state.gizmoDrag=false;state.gizmoAxis=-1;state.dragStartX=undefined;state.dragStartY=undefined;});canvas.addEventListener('wheel',e=>{state.distance=Math.max(7,Math.min(90,state.distance+e.deltaY*.035));drawScene()},{passive:true});canvas.addEventListener('click',selectAt);drawScene();}catch(e){setStatus('3D viewport error: '+e.message)}}
function drawScene(){if(!state.scene||!state.renderer)return;const scene=state.scene;while(scene.children.length>3)scene.remove(scene.children[scene.children.length-1]);state.objects.forEach((o,i)=>{const geo=new THREE.BoxGeometry(...o.size),mat=new THREE.MeshStandardMaterial({color:o.color||'#999999',roughness:.72,metalness:.08,emissive:i===state.selected?0x183a56:0x000000});const mesh=new THREE.Mesh(geo,mat);mesh.position.set(...o.position);mesh.rotation.set(...(o.rotation||[0,0,0]).map(v=>v*Math.PI/180));mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.index=i;scene.add(mesh);if(i===state.selected){const edges=new THREE.EdgesGeometry(geo);const line=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:0xf5ca28}));line.position.copy(mesh.position);scene.add(line)}});if(state.selected>=0){const o=state.objects[state.selected],g=new THREE.Group();g.position.set(...o.position);const dirs=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)],cols=[0xff5555,0x55dd88,0x5599ff];dirs.forEach((dir,axis)=>{let helper;if(state.tool==='rotate'){helper=new THREE.Mesh(new THREE.TorusGeometry(Math.max(1.7,Math.max(...o.size)*.72),.055,8,64),new THREE.MeshBasicMaterial({color:cols[axis],depthTest:false}));if(axis===0)helper.rotation.y=Math.PI/2;if(axis===1)helper.rotation.x=Math.PI/2;helper.renderOrder=10;helper.userData.gizmoAxis=axis;g.add(helper)}else{helper=new THREE.ArrowHelper(dir,new THREE.Vector3(0,0,0),Math.max(2.4,Math.max(...o.size)*.75),cols[axis],.55,.3);helper.userData.gizmoAxis=axis;helper.traverse(child=>{child.userData.gizmoAxis=axis});g.add(helper)}});g.userData.isGizmo=true;scene.add(g);state.gizmo=g}else state.gizmo=null;const canvas=state.renderer.domElement,w=canvas.clientWidth||640,h=canvas.clientHeight||500;state.renderer.setSize(w,h,false);state.camera.aspect=w/h;state.camera.position.set(Math.sin(state.yaw)*Math.cos(state.pitch)*state.distance,Math.sin(state.pitch)*state.distance,Math.cos(state.yaw)*Math.cos(state.pitch)*state.distance);state.camera.lookAt(...state.target);state.camera.updateProjectionMatrix();state.renderer.render(scene,state.camera)}
function setTool(tool){state.tool=tool;document.querySelectorAll('#dwStudio .ds-tool').forEach(b=>b.classList.toggle('active',b.id==='ds'+tool[0].toUpperCase()+tool.slice(1)));drawScene();setStatus(tool[0].toUpperCase()+tool.slice(1)+' tool · Drag an axis handle to edit the selected object.');}
 function focusSelected(){const o=state.objects[state.selected];if(!o){state.target=[0,1,0];state.distance=32;}else{state.target=[...o.position];state.distance=Math.max(9,Math.min(70,Math.max(...o.size)*3.2));}drawScene();setStatus(o?'Focused '+o.name+'.':'Camera reset to scene center.');}
function onDown(e){if(state.selected>=0&&state.gizmo){const rect=state.renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(p,state.camera);const hit=ray.intersectObjects(state.gizmo.children,true).find(h=>h.object.userData.gizmoAxis!==undefined);if(hit){const axis=hit.object.userData.gizmoAxis,o=state.objects[state.selected];state.gizmoAxis=axis;state.gizmoOrigin=JSON.parse(JSON.stringify(o));state.gizmoStart=e.clientX-e.clientY;state.drag=true;state.objectDrag=false;state.gizmoDrag=true;state.moved=false;return;}}state.drag=true;state.lastX=e.clientX;state.lastY=e.clientY;state.moved=false;state.objectDrag=!!(e.shiftKey&&state.selected>=0);state.dragStartX=e.clientX;state.dragStartY=e.clientY;state.dragOrigin=state.objectDrag?{x:state.objects[state.selected].position[0],z:state.objects[state.selected].position[2]}:null;}
function onMove(e){if(!state.drag)return;const dx=e.clientX-state.lastX,dy=e.clientY-state.lastY;if(Math.abs(dx)+Math.abs(dy)>2)state.moved=true;if(state.gizmoDrag&&state.selected>=0){const o=state.objects[state.selected],axis=state.gizmoAxis,delta=(e.clientX-e.clientY-state.gizmoStart)*state.distance/360, snap=+(document.getElementById('dsSnap')?.value||0),base=state.gizmoOrigin;if(state.tool==='move'){let v=base.position[axis]+delta;if(snap)v=Math.round(v/snap)*snap;o.position=[...base.position];o.position[axis]=v;}else if(state.tool==='rotate'){o.rotation=[...(base.rotation||[0,0,0])];o.rotation[axis]=(o.rotation[axis]||0)+(e.clientX-e.clientY-state.gizmoStart)*.8;}else{ o.size=[...base.size];o.size[axis]=Math.max(.1,base.size[axis]+delta*.35);}renderInspector();drawScene();state.lastX=e.clientX;state.lastY=e.clientY;return;}state.lastX=e.clientX;state.lastY=e.clientY;if(state.objectDrag&&state.selected>=0){const o=state.objects[state.selected],snap=+(document.getElementById('dsSnap')?.value||0),scale=state.distance/Math.max(260,state.renderer?.domElement.clientHeight||500);let x=state.dragOrigin.x+(e.clientX-(state.dragStartX??e.clientX))*scale,z=state.dragOrigin.z+(e.clientY-(state.dragStartY??e.clientY))*scale;if(snap){x=Math.round(x/snap)*snap;z=Math.round(z/snap)*snap}o.position[0]=x;o.position[2]=z;renderInspector();drawScene();return}state.yaw-=dx*.008;state.pitch=Math.max(.08,Math.min(1.48,state.pitch+dy*.006));drawScene()}
function selectAt(e){if(!state.renderer||!state.camera)return;const r=state.renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(p,state.camera);const hits=ray.intersectObjects(state.scene.children.filter(x=>x.userData.index!==undefined));if(hits.length){state.selected=hits[0].object.userData.index;renderTree();renderInspector();drawScene()}}
const original=window.showHubTab;
if(typeof original==='function'){window.showHubTab=function(tab,button){original(tab,button);if(tab==='create')mount();};}
window.addEventListener('keydown',e=>{if(!document.getElementById('dwStudio'))return;const tag=e.target&&e.target.tagName;if(['INPUT','TEXTAREA','SELECT'].includes(tag))return;if(e.key.toLowerCase()==='w'&&!e.ctrlKey&&!e.metaKey){setTool('move')}else if(e.key.toLowerCase()==='e'&&!e.ctrlKey&&!e.metaKey){setTool('rotate')}else if(e.key.toLowerCase()==='r'&&!e.ctrlKey&&!e.metaKey){setTool('scale')}else if(e.key==='Home'){e.preventDefault();focusSelected()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restoreHistory(history.index+(e.shiftKey?1:-1));}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();restoreHistory(history.index+1)}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();duplicateSelected()}else if((e.key==='Delete'||e.key==='Backspace')&&state.selected>=0){state.objects.splice(state.selected,1);state.selected=-1;changed() }});
window.addEventListener('resize',()=>{if(state.renderer&&document.getElementById('dwStudio'))drawScene()});
})();
