/* VYRA AI shared frontend. Each page module is initialized only when its elements exist. */
'use strict';
const $ = (id) => document.getElementById(id);
const escapeHtml = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Navigation is shared by every page.
const mobileMenu = $('mobileMenu');
const mainNav = document.querySelector('.main-nav');
if (mobileMenu && mainNav) {
  mobileMenu.addEventListener('click', () => mainNav.classList.toggle('open'));
  mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => mainNav.classList.remove('open')));
}

// Studio page only.
const form = $('generateForm');
if (form) {
  const promptInput = $('prompt'), charCount = $('charCount'), uploadArea = $('uploadArea');
  const imageFile = $('imageFile'), fileName = $('fileName'), imagePreview = $('imagePreview');
  const notice = $('notice'), generateBtn = $('generateBtn');
  const agnesKeyInput=$('agnesApiKey'),savedAgnesKey=()=>{try{return localStorage.getItem('vyra_agnes_key')||'';}catch(_){return '';}};
  if(agnesKeyInput)agnesKeyInput.value=savedAgnesKey();
  let publicPreview=false;
  fetch('/api/public-config').then(r=>r.ok?r.json():null).then(cfg=>{publicPreview=!!cfg?.public_mode;if(publicPreview){const imageTab=document.querySelector('[data-mode="image"]');if(imageTab){imageTab.disabled=true;imageTab.title='Image-to-video is not enabled in the public preview.';}const note=document.querySelector('.disclaimer');if(note)note.textContent='Public preview: use your own eligible Agnes API key for real text-to-video generation. Demo briefs and shared server libraries are disabled.';}}).catch(()=>{});
  $('saveAgnesKey')?.addEventListener('click',()=>{const key=agnesKeyInput?.value.trim()||'';if(!key)return showNotice('Paste your provider key first.',true);try{localStorage.setItem('vyra_agnes_key',key);showNotice('Provider key saved in this browser only.');}catch(_){showNotice('Browser storage is unavailable; the key was not saved.',true);}});
  $('clearAgnesKey')?.addEventListener('click',()=>{try{localStorage.removeItem('vyra_agnes_key');}catch(_){}if(agnesKeyInput)agnesKeyInput.value='';showNotice('Provider key cleared from this browser.');});
  let mode = 'text', previewObjectUrl = null;
  const showNotice = (message, error=false) => {
    if (!notice) return;
    notice.textContent = message; notice.classList.remove('hidden','error');
    if (error) notice.classList.add('error');
  };
  const hideNotice = () => notice && notice.classList.add('hidden');
  const validateImage = file => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WEBP image.');
    if (!file.size) throw new Error('The selected image is empty.');
    if (file.size > 10*1024*1024) throw new Error('Image is too large. Maximum size is 10 MB.');
  };
  promptInput?.addEventListener('input', () => {
    if (charCount) charCount.textContent = `${promptInput.value.length} / 1200`;
    const title = $('previewTitle'), sub = $('previewSub');
    if (title && promptInput.value.trim()) {
      title.textContent = promptInput.value.trim().slice(0,54) + (promptInput.value.trim().length>54?'…':'');
      if (sub) sub.textContent = mode === 'image' ? 'Image-to-video concept · not rendered' : 'Text-to-video concept · not rendered';
    } else if (title) { title.textContent='A blank canvas'; if(sub) sub.textContent='Choose a mode and describe your scene.'; }
  });
  document.querySelectorAll('.mode-tab').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active'); mode = tab.dataset.mode || 'text';
    uploadArea?.classList.toggle('hidden', mode !== 'image'); hideNotice();
  }));
  imageFile?.addEventListener('change', () => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null; imagePreview?.classList.add('hidden');
    const file = imageFile.files?.[0]; if (!file) { if(fileName) fileName.textContent=''; return; }
    try { validateImage(file); if(fileName) fileName.textContent=`Selected: ${file.name} · ${(file.size/1048576).toFixed(2)} MB`;
      previewObjectUrl=URL.createObjectURL(file); if(imagePreview){imagePreview.src=previewObjectUrl;imagePreview.classList.remove('hidden');} hideNotice();
    } catch(err) { imageFile.value=''; if(fileName) fileName.textContent=''; showNotice(err.message,true); }
  });
  if (uploadArea && imageFile) {
    ['dragenter','dragover'].forEach(name => uploadArea.addEventListener(name,e=>{e.preventDefault();uploadArea.classList.add('drag-over');}));
    ['dragleave','drop'].forEach(name => uploadArea.addEventListener(name,e=>{e.preventDefault();uploadArea.classList.remove('drag-over');}));
    uploadArea.addEventListener('drop',e=>{const file=e.dataTransfer?.files?.[0];if(!file)return;const dt=new DataTransfer();dt.items.add(file);imageFile.files=dt.files;imageFile.dispatchEvent(new Event('change'));});
  }
  $('ratio')?.addEventListener('change',e=>{const ratio=e.target.value;const fmt=$('previewFormat'),canvas=$('previewCanvas');if(fmt)fmt.textContent=ratio;if(canvas)canvas.style.aspectRatio=ratio.replace(':',' / ');});
  form.addEventListener('submit', async e => {
    e.preventDefault(); const prompt=promptInput.value.trim();
    if(prompt.length<3)return showNotice('Please write at least 3 characters about your video.',true);
    if(mode==='image'&&!imageFile?.files?.[0])return showNotice('Choose a starting image for image-to-video mode.',true);
    if(mode==='image'){try{validateImage(imageFile.files[0]);}catch(err){return showNotice(err.message,true);}}
    generateBtn.disabled=true;generateBtn.textContent='Preparing generation…';hideNotice();
    const style=$('style')?.value||'Cinematic', ratio=$('ratio')?.value||'16:9', duration=Number($('duration')?.value||5);
    try {
      const configResponse=await fetch('/api/public-config');
      const liveConfig=configResponse.ok?await configResponse.json():{public_mode:false};
      publicPreview=!!liveConfig.public_mode;
      const apiKey=savedAgnesKey()||agnesKeyInput?.value.trim()||'';
      if(publicPreview&&!apiKey)throw new Error('Public AI Studio requires your own eligible Agnes API key. Demo-only generation is disabled in this public preview.');
      if(apiKey){
        if(mode==='image')throw new Error('The first live provider integration currently supports text-to-video. Image-to-video is being added next.');
        if(![4,5,6,8,10,12].includes(duration))throw new Error('Choose a supported duration: 4, 5, 6, 8, 10 or 12 seconds.');
        generateBtn.textContent='Submitting to Agnes…';
        const response=await fetch('/api/agnes/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Agnes-Api-Key':apiKey},body:JSON.stringify({prompt,style,duration,aspect_ratio:ratio})});
        const result=await response.json();if(!response.ok)throw new Error(result.detail?.message||result.detail||'The provider could not accept this request.');
        if($('previewTitle'))$('previewTitle').textContent='Generation submitted';
        if($('previewSub'))$('previewSub').textContent='Agnes Video 2.5 Flash · 720p · live job';
        showNotice(`Real generation submitted. Task: ${result.job_id}. VYRA will check the provider for the finished video.`);
        let attempts=0;
        const poll=async()=>{if(attempts++>=60){showNotice('The provider is still processing. Return to this page and submit the task ID again after a while. Task: '+result.job_id,true);return;}
          try{const r=await fetch(`/api/agnes/jobs/${encodeURIComponent(result.job_id)}`,{headers:{'X-Agnes-Api-Key':apiKey}});const data=await r.json();if(!r.ok)throw new Error(data.detail?.message||data.detail||'Could not check generation status.');
            if(data.status==='completed'&&data.video_url){showNotice('Your AI video is ready. Open the finished result using the link below.');const link=document.createElement('a');link.href=data.video_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open generated video ↗';link.className='provider-result-link';notice.append(document.createElement('br'),link);if($('previewTitle'))$('previewTitle').textContent='Your video is ready';if($('previewSub'))$('previewSub').textContent='Generated by Agnes Video 2.5 Flash';return;}
            if(data.status==='failed'||data.status==='error')throw new Error(data.error||'The provider reported that generation failed.');
            showNotice(`Generation is ${data.status||'processing'}${data.progress!=null?` · ${data.progress}%`:''}. Checking again shortly…`);setTimeout(poll,15000);
          }catch(err){showNotice(err.message,true);}
        };setTimeout(poll,12000);
      }else{
        let response;if(mode==='image'){const data=new FormData();data.append('prompt',prompt);data.append('style',style);data.append('aspect_ratio',ratio);data.append('duration',duration);data.append('image',imageFile.files[0]);response=await fetch('/api/generate-image',{method:'POST',body:data});}
        else response=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,mode,style,aspect_ratio:ratio,duration})});
        const result=await response.json();if(!response.ok)throw new Error(result.detail||'Could not save this request.');
        showNotice('Demo brief saved. Add a valid Agnes API key to submit a real text-to-video generation request.');
        if($('previewTitle'))$('previewTitle').textContent='Demo brief saved';
        if($('previewSub'))$('previewSub').textContent='Saved in My Creations · no video rendered';
      }
    } catch(err){showNotice(err.message||'Something went wrong. Check that the VYRA server is running.',true);}
    finally{generateBtn.disabled=false;generateBtn.innerHTML='<span>✦</span> Generate video <span class="btn-arrow">→</span>';}
  });
}

// Creations page: demo briefs, uploaded images, and locally exported videos.
if ($('historyList') || $('projectsList')) {
  const historyList=$('historyList'), uploadsList=$('uploadsList'), projectsList=$('projectsList');
  async function jsonFetch(url,options){const r=await fetch(url,options);const data=await r.json();if(!r.ok)throw new Error(data.detail||'Request failed.');return data;}
  async function loadCreations(){
    try {
      const [jobs,uploads,projects]=await Promise.all([jsonFetch('/api/jobs'),jsonFetch('/api/uploads'),jsonFetch('/api/projects')]);
      if(historyList) historyList.innerHTML=jobs.length?jobs.map(j=>`<article class="history-card"><strong>${escapeHtml(j.prompt)}</strong><p>${escapeHtml(j.style)} · ${escapeHtml(j.aspect_ratio)} · ${j.duration}s · ${j.mode==='image'?'Image to video':'Text to video'}</p><small>DEMO BRIEF · ${escapeHtml(new Date(j.created_at).toLocaleString())} · NOT RENDERED</small></article>`).join(''):'<div class="empty-history"><span>◈</span><p>No creative briefs saved yet.</p></div>';
      if(uploadsList) uploadsList.innerHTML=uploads.length?uploads.map(u=>`<article class="upload-card"><img src="${escapeHtml(u.url)}" alt="${escapeHtml(u.filename)}" loading="lazy"><div><strong>${escapeHtml(u.filename)}</strong><small>${(u.size_bytes/1048576).toFixed(2)} MB · ${escapeHtml(new Date(u.created_at).toLocaleDateString())}</small></div><button class="small-danger" data-delete-upload="${escapeHtml(u.id)}">Delete</button></article>`).join(''):'<div class="empty-history"><p>No uploaded images yet.</p></div>';
      if($('uploadCount'))$('uploadCount').textContent=`${uploads.length} ${uploads.length===1?'image':'images'}`;
      if(projectsList) projectsList.innerHTML=projects.length?projects.map(p=>`<article class="saved-project"><video src="${escapeHtml(p.url)}" controls preload="metadata"></video><div class="saved-project-info"><strong>${escapeHtml(p.name)}</strong><small>${(p.size_bytes/1048576).toFixed(2)} MB · ${escapeHtml(new Date(p.created_at).toLocaleString())}</small><div class="saved-project-actions"><a href="${escapeHtml(p.url)}" download="${escapeHtml(p.filename)}">Download</a><button class="small-danger" data-delete-project="${escapeHtml(p.id)}">Delete</button></div></div></article>`).join(''):'<div class="empty-history"><span>◈</span><p>Your exported videos will appear here after you save them from the editor.</p></div>';
    } catch(err){if(historyList)historyList.innerHTML=`<div class="notice error">${escapeHtml(err.message)}</div>`;}
  }
  document.addEventListener('click',async e=>{
    const delProject=e.target.closest('[data-delete-project]'),delUpload=e.target.closest('[data-delete-upload]');
    if(delProject&&confirm('Delete this saved video from this computer?')){try{await jsonFetch(`/api/projects/${delProject.dataset.deleteProject}`,{method:'DELETE'});await loadCreations();}catch(err){alert(err.message);}}
    if(delUpload&&confirm('Delete this uploaded image?')){try{await jsonFetch(`/api/uploads/${delUpload.dataset.deleteUpload}`,{method:'DELETE'});await loadCreations();}catch(err){alert(err.message);}}
  });
  $('clearHistory')?.addEventListener('click',async()=>{if(!confirm('Clear all saved demo briefs? Your videos and uploaded images will remain.'))return;try{await jsonFetch('/api/jobs',{method:'DELETE'});await loadCreations();}catch(err){alert(err.message);}});
  loadCreations();
}

// Editor page: local video preview, trim range, speed, volume, text overlay and WebM export.
if ($('editorVideo')) {
  const video=$('editorVideo'),fileInput=$('videoFile'),empty=$('editorEmpty'),stage=$('editorStage');
  const startInput=$('trimStart'),endInput=$('trimEnd'),startLabel=$('trimStartLabel'),endLabel=$('trimEndLabel');
  const seek=$('seekBar'),timeLabel=$('timeLabel'),overlayText=$('overlayText'),overlay=$('videoOverlay');
  const exportBtn=$('exportVideo'),saveBtn=$('saveProject'),status=$('editorStatus');
  const brightness=$('brightnessControl'),contrast=$('contrastControl'),saturation=$('saturationControl'),preset=$('tonePreset'),fit=$('fitControl');
  const rotation=$('rotationControl'),flip=$('flipControl'),aspect=$('aspectControl'),resolution=$('resolutionControl'),fps=$('fpsControl'),quality=$('qualityControl');
  const titleSize=$('titleSize'),titleColor=$('titleColor'),titlePosition=$('titlePosition'),titleStart=$('titleStart'),titleEnd=$('titleEnd');
  const titleSizeLabel=$('titleSizeLabel'),titleStartLabel=$('titleStartLabel'),titleEndLabel=$('titleEndLabel');
  let sourceUrl=null,exportBlob=null,videoName='Untitled edit',isExporting=false;
  const say=(msg,error=false)=>{if(status){status.textContent=msg;status.classList.toggle('error',error);}};
  fetch('/api/public-config').then(r=>r.ok?r.json():null).then(cfg=>{if(cfg?.public_mode&&saveBtn){saveBtn.disabled=true;saveBtn.textContent='Server library unavailable in public preview';}}).catch(()=>{});
  const fmt=t=>{if(!Number.isFinite(t))return '00:00';const m=Math.floor(t/60),s=Math.floor(t%60);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;};
  function syncTrim(){const d=video.duration||0;let a=Math.min(Number(startInput.value)||0,d),b=Math.min(Number(endInput.value)||d,d);if(b<=a)b=Math.min(d,a+0.1);startInput.value=a;endInput.value=b;startLabel.textContent=fmt(a);endLabel.textContent=fmt(b);}
  function updateTime(){if(!video.duration)return;seek.value=(video.currentTime/video.duration)*100;timeLabel.textContent=`${fmt(video.currentTime)} / ${fmt(video.duration)}`;applyKeyframePreview();}
  function applyKeyframePreview(){const c=clips[selectedClip];if(!c)return;const keys=c.keyframes||[];let values={brightness:Number(brightness?.value||100),contrast:Number(contrast?.value||100),saturation:Number(saturation?.value||100),rotation:Number(rotation?.value||0)};if(keys.length){const t=video.currentTime;let before=keys[0],after=keys[keys.length-1];for(let i=0;i<keys.length;i++){if(keys[i].time<=t)before=keys[i];if(keys[i].time>=t){after=keys[i];break;}}const span=after.time-before.time,p=span>0?Math.max(0,Math.min(1,(t-before.time)/span)):0;for(const key of Object.keys(values))values[key]=Number(before[key]??values[key])+(Number(after[key]??values[key])-Number(before[key]??values[key]))*p;}video.style.filter=`brightness(${values.brightness}%) contrast(${values.contrast}%) saturate(${values.saturation}%)`;const f=flip?.value||'none';video.style.transform=`rotate(${values.rotation}deg) scale(${f==='horizontal'?-1:1},${f==='vertical'?-1:1})`;const trans=c.transition||'cut',fade=trans==='fade'?.5:trans==='fade1'?1:trans==='fade15'?1.5:0,remaining=c.end-video.currentTime;let alpha=1;if(fade&&remaining<fade)alpha=Math.min(alpha,Math.max(0,remaining/fade));if(c.fadeIn&&video.currentTime-c.start<c.fadeIn)alpha=Math.min(alpha,Math.max(0,(video.currentTime-c.start)/c.fadeIn));video.style.opacity=String(alpha);}
  // VYRA 1.2: multi-clip assembly, audio lanes and browser-local project recovery.
  const audioInput=$('audioFiles'),videoTracks=$('videoTracks'),audioTracks=$('audioTracks');
  let clips=[],audioItems=[],selectedClip=0,projectDB=null,saveTimer=null,activeProjectKey=null;
  const openProjectDB=()=>new Promise((resolve,reject)=>{const req=indexedDB.open('vyra-projects-v12',1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('assets'))db.createObjectStore('assets');if(!db.objectStoreNames.contains('projects'))db.createObjectStore('projects');};req.onsuccess=()=>{projectDB=req.result;resolve(projectDB);};req.onerror=()=>reject(req.error);});
  const dbPut=(store,key,value)=>new Promise((resolve,reject)=>{const tx=projectDB.transaction(store,'readwrite');tx.objectStore(store).put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  const dbGet=(store,key)=>new Promise((resolve,reject)=>{const req=projectDB.transaction(store).objectStore(store).get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const dbClear=store=>new Promise((resolve,reject)=>{const tx=projectDB.transaction(store,'readwrite');tx.objectStore(store).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  const dbDelete=(store,key)=>new Promise((resolve,reject)=>{const tx=projectDB.transaction(store,'readwrite');tx.objectStore(store).delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  const dbKeys=store=>new Promise((resolve,reject)=>{const req=projectDB.transaction(store).objectStore(store).getAllKeys();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const clipLabel=c=>`${c.name} · ${fmt(c.end-c.start)}`;
  function renderTracks(){
    if(videoTracks)videoTracks.innerHTML=clips.map((c,i)=>`<div class="track-row ${i===selectedClip?'track-selected':''}"><span class="track-label">VIDEO ${String(i+1).padStart(2,'0')}</span><div class="track-lane"><button class="timeline-clip" data-clip-select="${i}" title="Select ${escapeHtml(c.name)}">${escapeHtml(clipLabel(c))}${(c.keyframes||[]).length?` · ◆${c.keyframes.length}`:''}</button></div></div>`).join('')||'<div class="timeline-note">No video clips yet. Add one or more videos to start.</div>';
    if(audioTracks)audioTracks.innerHTML=audioItems.map((a,i)=>`<div class="track-row"><span class="track-label">AUDIO ${i+1}</span><div class="track-lane audio-lane"><span class="audio-placeholder">♫ ${escapeHtml(a.name)}</span><input class="audio-volume" data-audio-volume="${i}" type="range" min="0" max="1" step="0.05" value="${a.volume}" aria-label="${escapeHtml(a.name)} volume"><label class="fade-control">IN <input data-audio-fade="in:${i}" type="number" min="0" max="10" step="0.5" value="${a.fadeIn||0}" aria-label="Fade in seconds"></label><label class="fade-control">OUT <input data-audio-fade="out:${i}" type="number" min="0" max="10" step="0.5" value="${a.fadeOut||0}" aria-label="Fade out seconds"></label><button class="audio-remove" data-audio-remove="${i}" type="button">×</button></div></div>`).join('');
    const duration=clips.reduce((n,c)=>n+(c.end-c.start)/Math.max(.1,Number(c.speed||1)),0);if($('timelineDuration')){$('timelineDuration').textContent=fmt(duration);$('timelineDuration').dataset.seconds=String(duration);}if(titleStart)titleStart.max=duration||100;if(titleEnd){const wasAtEnd=Number(titleEnd.value)>=Number(titleEnd.max)-.05;titleEnd.max=duration||100;if(wasAtEnd)titleEnd.value=duration||100;}
  }
  async function autosaveProject(){
    if(!projectDB)return;try{const payload={id:activeProjectKey,name:$('projectName')?.value||'Untitled edit',clips:clips.map(({id,name,start,end,speed,keyframes,transition})=>({id,name,start,end,speed,keyframes:keyframes||[],transition:transition||'cut'})),audio:audioItems.map(({id,name,volume,fadeIn,fadeOut})=>({id,name,volume,fadeIn,fadeOut})),selectedClip,settings:{overlayText:overlayText?.value||'',brightness:brightness?.value,contrast:contrast?.value,saturation:saturation?.value,preset:preset?.value,fit:fit?.value,rotation:rotation?.value,flip:flip?.value,aspect:aspect?.value,titleSize:titleSize?.value,titleColor:titleColor?.value,titlePosition:titlePosition?.value,titleStart:titleStart?.value,titleEnd:titleEnd?.value,titleAnimation:$('titleAnimation')?.value,transitionControl:$('transitionControl')?.value},savedAt:new Date().toISOString()};await dbPut('projects','autosave',payload);const state=$('autosaveState');if(state)state.textContent='● SAVED '+new Date().toLocaleTimeString();}catch(err){const state=$('autosaveState');if(state)state.textContent='● AUTOSAVE ERROR';console.warn('VYRA autosave:',err);}
  }
  function queueAutosave(){clearTimeout(saveTimer);const state=$('autosaveState');if(state)state.textContent='● SAVING…';saveTimer=setTimeout(autosaveProject,700);}
  async function loadClip(index,autoplay=false){if(index<0||index>=clips.length)return;const previous=clips[selectedClip];selectedClip=index;const c=clips[index];c.fadeIn=autoplay&&previous&&previous.transition&&previous.transition!=='cut'?(previous.transition==='fade'?.5:previous.transition==='fade1'?1:1.5):0;video.style.opacity=c.fadeIn?'0':'1';if(autoplay)video.addEventListener('loadedmetadata',()=>{const playNow=()=>video.play().catch(()=>{});if(Math.abs(video.currentTime-Number(c.start||0))<.05)playNow();else video.addEventListener('seeked',playNow,{once:true});},{once:true});if(sourceUrl)URL.revokeObjectURL(sourceUrl);sourceUrl=URL.createObjectURL(c.file);video.pause();video.src=sourceUrl;video.playbackRate=Number(c.speed||1);video.load();video.classList.remove('hidden');empty?.classList.add('hidden');stage?.classList.remove('hidden');videoName=$('projectName')?.value||c.name.replace(/\.[^.]+$/,'');if(startInput)startInput.value=c.start;if(endInput)endInput.value=c.end;if($('transitionControl'))$('transitionControl').value=c.transition||'cut';renderTracks();queueAutosave();}
  function addVideoFiles(files){for(const file of files){if(!file.type.startsWith('video/'))continue;if(file.size>500*1024*1024){say(`${file.name} is larger than 500 MB and was skipped.`,true);continue;}const id=crypto.randomUUID();clips.push({id,name:file.name,file,start:0,end:0,speed:1,keyframes:[],transition:'cut'});const index=clips.length-1;const probe=document.createElement('video');probe.preload='metadata';probe.src=URL.createObjectURL(file);probe.onloadedmetadata=()=>{clips[index].end=probe.duration||0;URL.revokeObjectURL(probe.src);renderTracks();queueAutosave();if(index===0)loadClip(0);};probe.onerror=()=>{URL.revokeObjectURL(probe.src);say(`Could not read ${file.name}.`,true);};}if(clips.length) say(`${files.length} file(s) added to the video sequence. Select any clip in the timeline.`);}
  fileInput?.addEventListener('change',()=>{const files=[...(fileInput.files||[])];if(files.length)addVideoFiles(files);fileInput.value='';});
  $('videoFileFallback')?.addEventListener('change',e=>{const files=[...(e.target.files||[])];if(files.length)addVideoFiles(files);e.target.value='';});
  audioInput?.addEventListener('change',()=>{for(const file of [...(audioInput.files||[])]){if(!file.type.startsWith('audio/'))continue;const id=crypto.randomUUID(),url=URL.createObjectURL(file),el=new Audio(url);el.preload='metadata';el.volume=.8;const item={id,name:file.name,file,url,element:el,volume:.8,fadeIn:0,fadeOut:0};el.ontimeupdate=()=>{const d=el.duration||0,t=el.currentTime,fi=item.fadeIn||0,fo=item.fadeOut||0;let gain=item.volume;if(fi>0&&t<fi)gain*=t/fi;if(fo>0&&d-t<fo)gain*=Math.max(0,(d-t)/fo);el.volume=Math.max(0,Math.min(1,gain));};audioItems.push(item);}renderTracks();queueAutosave();say(`${audioInput.files.length} audio file(s) added. Audio tracks are available for preview.`);audioInput.value='';});
  videoTracks?.addEventListener('click',e=>{const b=e.target.closest('[data-clip-select]');if(b)loadClip(Number(b.dataset.clipSelect));});
  audioTracks?.addEventListener('input',e=>{const r=e.target.closest('[data-audio-volume]');if(!r)return;const a=audioItems[Number(r.dataset.audioVolume)];if(a){a.volume=Number(r.value);a.element.volume=a.volume;queueAutosave();}});
  audioTracks?.addEventListener('change',e=>{const r=e.target.closest('[data-audio-fade]');if(!r)return;const [edge,index]=r.dataset.audioFade.split(':');const a=audioItems[Number(index)];if(a){a[edge==='in'?'fadeIn':'fadeOut']=Math.max(0,Number(r.value)||0);queueAutosave();}});
  audioTracks?.addEventListener('click',e=>{const b=e.target.closest('[data-audio-remove]');if(!b)return;const a=audioItems.splice(Number(b.dataset.audioRemove),1)[0];a?.element.pause();if(a?.url)URL.revokeObjectURL(a.url);renderTracks();queueAutosave();});
  $('moveClipLeft')?.addEventListener('click',()=>{if(selectedClip<=0)return;[clips[selectedClip-1],clips[selectedClip]]=[clips[selectedClip],clips[selectedClip-1]];selectedClip--;renderTracks();queueAutosave();});
  $('moveClipRight')?.addEventListener('click',()=>{if(selectedClip>=clips.length-1)return;[clips[selectedClip+1],clips[selectedClip]]=[clips[selectedClip],clips[selectedClip+1]];selectedClip++;renderTracks();queueAutosave();});
  $('removeClip')?.addEventListener('click',()=>{if(!clips.length)return;clips.splice(selectedClip,1);selectedClip=Math.max(0,Math.min(selectedClip,clips.length-1));if(clips.length)loadClip(selectedClip);else{video.pause();video.removeAttribute('src');video.load();video.classList.add('hidden');empty?.classList.remove('hidden');renderTracks();queueAutosave();}});
  $('splitClip')?.addEventListener('click',()=>{const c=clips[selectedClip];if(!c||!video.duration)return say('Select a loaded video clip before splitting.',true);const cut=video.currentTime;if(cut<=c.start+.1||cut>=c.end-.1)return say('Move the playhead inside the selected clip to split it.',true);const right={...c,id:crypto.randomUUID(),start:cut,keyframes:(c.keyframes||[]).filter(k=>k.time>=cut).map(k=>({...k}))};c.end=cut;c.keyframes=(c.keyframes||[]).filter(k=>k.time<cut);clips.splice(selectedClip+1,0,right);renderTracks();queueAutosave();say(`Clip split at ${fmt(cut)}. Both pieces remain editable.`);});
  $('addKeyframe')?.addEventListener('click',()=>{const c=clips[selectedClip];if(!c||!video.duration)return say('Select a video clip before adding a keyframe.',true);const k={time:video.currentTime,brightness:Number(brightness?.value||100),contrast:Number(contrast?.value||100),saturation:Number(saturation?.value||100),rotation:Number(rotation?.value||0)};c.keyframes=c.keyframes||[];const old=c.keyframes.findIndex(x=>Math.abs(x.time-k.time)<.05);if(old>=0)c.keyframes[old]=k;else c.keyframes.push(k);c.keyframes.sort((a,b)=>a.time-b.time);renderTracks();queueAutosave();say(`Keyframe added at ${fmt(k.time)} for color and rotation.`);});
  $('transitionControl')?.addEventListener('change',e=>{const c=clips[selectedClip];if(c){c.transition=e.target.value;queueAutosave();say('Transition preview updated for this clip.');}});
  $('newProject')?.addEventListener('click',async()=>{if(!confirm('Start a new project? The current autosave will be replaced.'))return;clips=[];audioItems.forEach(a=>{a.element.pause();URL.revokeObjectURL(a.url);});audioItems=[];selectedClip=0;activeProjectKey=null;video.pause();video.removeAttribute('src');video.load();video.classList.add('hidden');empty?.classList.remove('hidden');$('projectName').value='Untitled edit';renderTracks();await dbPut('projects','autosave',{name:'Untitled edit',clips:[],audio:[],savedAt:new Date().toISOString()});say('New empty project created.');});
  async function restoreProjectPayload(saved){
    clips=[];audioItems.forEach(a=>a.element.pause());audioItems=[];
    for(const meta of saved.clips||[]){const file=await dbGet('assets',meta.id);if(file)clips.push({...meta,file,keyframes:meta.keyframes||[],transition:meta.transition||'cut'});}
    for(const meta of saved.audio||[]){const file=await dbGet('assets',meta.id);if(file){const url=URL.createObjectURL(file),el=new Audio(url),item={...meta,file,url,element:el};el.volume=Number(meta.volume??.8);el.ontimeupdate=()=>{const d=el.duration||0,t=el.currentTime,fi=item.fadeIn||0,fo=item.fadeOut||0;let gain=item.volume;if(fi>0&&t<fi)gain*=t/fi;if(fo>0&&d-t<fo)gain*=Math.max(0,(d-t)/fo);el.volume=Math.max(0,Math.min(1,gain));};audioItems.push(item);}}
    $('projectName').value=saved.name||'Recovered project';activeProjectKey=saved.id||null;selectedClip=Math.min(saved.selectedClip||0,Math.max(0,clips.length-1));
    const st=saved.settings||{},settingIds={brightness:'brightnessControl',contrast:'contrastControl',saturation:'saturationControl',preset:'tonePreset',fit:'fitControl',rotation:'rotationControl',flip:'flipControl',aspect:'aspectControl',titleAnimation:'titleAnimation',transitionControl:'transitionControl'};
    for(const [k,v] of Object.entries(st)){const el=$(settingIds[k]||k);if(el&&v!==undefined&&v!==null)el.value=v;}
    renderTracks();if(clips.length)await loadClip(selectedClip);applyAdjustments();updateOverlay();queueAutosave();
  }
  $('restoreProject')?.addEventListener('click',async()=>{try{const saved=await dbGet('projects','autosave');if(!saved)return say('No browser autosave was found.',true);await restoreProjectPayload(saved);say(`Recovered autosave from ${new Date(saved.savedAt).toLocaleString()}.`);}catch(err){say('Could not recover this project: '+err.message,true);}});
  // Persist original media blobs in IndexedDB so recovery survives closing the browser.
  const persistAssets=async()=>{if(!projectDB)return;for(const c of clips)await dbPut('assets',c.id,c.file);for(const a of audioItems)await dbPut('assets',a.id,a.file);};
  const projectDBReady=openProjectDB();projectDBReady.then(async()=>{const saved=await dbGet('projects','autosave');if(saved){const state=$('autosaveState');if(state)state.textContent='● RECOVERY AVAILABLE';} }).catch(()=>say('Browser storage is unavailable; autosave may not work.',true));
  const savedProjectList=$('savedProjectList');
  async function refreshSavedProjects(){if(!projectDB)return;const keys=(await dbKeys('projects')).filter(k=>String(k).startsWith('saved:'));const options=[];for(const key of keys){const item=await dbGet('projects',key);if(item)options.push({key,name:item.name||'Untitled project',savedAt:item.savedAt||''});}options.sort((a,b)=>b.savedAt.localeCompare(a.savedAt));if(savedProjectList){const current=activeProjectKey;savedProjectList.innerHTML='<option value="">Saved projects…</option>'+options.map(o=>`<option value="${escapeHtml(o.key)}">${escapeHtml(o.name)} · ${escapeHtml(o.savedAt?new Date(o.savedAt).toLocaleDateString():'')}</option>`).join('');if(current&&options.some(o=>o.key===`saved:${current}`))savedProjectList.value=`saved:${current}`;}}
  $('saveLocalProject')?.addEventListener('click',async()=>{try{await projectDBReady;await persistAssets();await autosaveProject();const payload=await dbGet('projects','autosave');if(!activeProjectKey)activeProjectKey=crypto.randomUUID();payload.id=activeProjectKey;payload.savedAt=new Date().toISOString();await dbPut('projects',`saved:${activeProjectKey}`,payload);await dbPut('projects','autosave',payload);await refreshSavedProjects();if(savedProjectList)savedProjectList.value=`saved:${activeProjectKey}`;say(`Saved “${payload.name}” to this browser’s project library.`);}catch(err){say('Could not save this project: '+err.message,true);}});
  $('loadLocalProject')?.addEventListener('click',async()=>{const key=savedProjectList?.value;if(!key)return say('Choose a saved project first.',true);try{const payload=await dbGet('projects',key);if(!payload)return say('That saved project could not be found.',true);await restoreProjectPayload(payload);await dbPut('projects','autosave',payload);say(`Loaded “${payload.name}”.`);}catch(err){say('Could not load project: '+err.message,true);}});
  $('deleteLocalProject')?.addEventListener('click',async()=>{const key=savedProjectList?.value;if(!key)return say('Choose a saved project to delete.',true);if(!confirm('Delete this saved project from this browser? Imported media used by other projects will remain.'))return;try{await dbDelete('projects',key);if(activeProjectKey&&key===`saved:${activeProjectKey}`)activeProjectKey=null;await refreshSavedProjects();say('Saved project deleted.');}catch(err){say('Could not delete project: '+err.message,true);}});
  projectDBReady.then(refreshSavedProjects).catch(()=>{});
  const originalQueue=queueAutosave;queueAutosave=()=>{exportBlob=null;if(saveBtn)saveBtn.disabled=true;projectDBReady.then(()=>persistAssets()).then(originalQueue).catch(()=>originalQueue());};
  $('projectName')?.addEventListener('input',queueAutosave);
  [overlayText,brightness,contrast,saturation,preset,rotation,flip,aspect,titleSize,titleColor,titlePosition,titleStart,titleEnd,$('titleAnimation')].forEach(el=>{el?.addEventListener('input',queueAutosave);el?.addEventListener('change',queueAutosave);});

  video.addEventListener('loadedmetadata',()=>{const td=$('timelineDuration');if(td)td.textContent=fmt(video.duration);const clip=$('videoClip');if(clip)clip.textContent=`SOURCE CLIP · ${fmt(video.duration)}`;startInput.max=video.duration;endInput.max=video.duration;startInput.value=clips[selectedClip]?.start??0;endInput.value=clips[selectedClip]?.end||video.duration;if(titleStartLabel)titleStartLabel.textContent=fmt(Number(titleStart?.value||0));if(titleEndLabel)titleEndLabel.textContent=Number(titleEnd?.value||0)>=Number(titleEnd?.max||0)-.05?'End':fmt(Number(titleEnd?.value||0));syncTrim();seek.value=0;video.currentTime=Number(clips[selectedClip]?.start||0);updateTime();updateOverlay();});
  video.addEventListener('timeupdate',()=>{updateTime();updateOverlay();const active=clips[selectedClip];if(active&&video.currentTime>=active.end-.03&&!video.paused){video.pause();if(selectedClip<clips.length-1)loadClip(selectedClip+1,true);}});video.addEventListener('ended',()=>{updateTime();if(clips.length&&selectedClip<clips.length-1){loadClip(selectedClip+1,true);}});
  $('playPause')?.addEventListener('click',()=>{if(video.paused){video.play().catch(()=>say('The browser could not play this video.',true));audioItems.forEach(a=>{a.element.currentTime=0;a.element.volume=a.volume;a.element.play().catch(()=>{});});}else{video.pause();audioItems.forEach(a=>a.element.pause());}});
  seek?.addEventListener('input',()=>{if(video.duration)video.currentTime=(Number(seek.value)/100)*video.duration;});
  startInput?.addEventListener('input',()=>{if(Number(startInput.value)>=Number(endInput.value))endInput.value=Math.min(video.duration,Number(startInput.value)+0.1);syncTrim();if(clips[selectedClip]){clips[selectedClip].start=Number(startInput.value);queueAutosave();}});
  endInput?.addEventListener('input',()=>{if(Number(endInput.value)<=Number(startInput.value))startInput.value=Math.max(0,Number(endInput.value)-0.1);syncTrim();if(clips[selectedClip]){clips[selectedClip].end=Number(endInput.value);queueAutosave();}});
  $('speedControl')?.addEventListener('change',e=>{video.playbackRate=Number(e.target.value);if(clips[selectedClip]){clips[selectedClip].speed=video.playbackRate;queueAutosave();}});
  $('volumeControl')?.addEventListener('input',e=>{video.volume=Number(e.target.value);$('volumeLabel').textContent=`${Math.round(video.volume*100)}%`;});
  $('muteVideo')?.addEventListener('click',()=>{video.muted=!video.muted;$('muteVideo').textContent=video.muted?'Unmute':'Mute';});
  function updateOverlay(){if(!overlay)return;overlay.textContent=overlayText?.value||'';overlay.dataset.animation=$('titleAnimation')?.value||'none';const currentClip=clips[selectedClip],offset=clips.slice(0,selectedClip).reduce((n,c)=>n+(c.end-c.start)/Math.max(.1,Number(c.speed||1)),0),t=offset+Math.max(0,(video.currentTime||0)-Number(currentClip?.start||0)),from=Number(titleStart?.value||0),to=Number(titleEnd?.value||$('timelineDuration')?.dataset?.seconds||video.duration||0);const visible=!!overlayText?.value.trim()&&(!video.duration||(t>=from&&t<=to));overlay.classList.toggle('hidden',!visible);overlay.style.color=titleColor?.value||'#fff';overlay.style.fontSize=`${Number(titleSize?.value||5)*0.8}vw`;overlay.style.textAlign=titlePosition?.value?.includes('left')?'left':titlePosition?.value?.includes('right')?'right':'center';overlay.style.top=titlePosition?.value==='top'?'8%':titlePosition?.value==='center'?'50%':'auto';overlay.style.bottom=titlePosition?.value.startsWith('bottom')?'8%':'auto';overlay.style.transform=titlePosition?.value==='center'?'translateY(-50%)':'none';if(overlay.dataset.animation==='fade'){const span=Math.max(.01,to-from),edge=Math.min(.35,span/2),alpha=Math.min(1,(t-from)/edge,(to-t)/edge);overlay.style.opacity=String(Math.max(0,alpha));}else overlay.style.opacity='1';overlay.style.left=titlePosition?.value==='bottom-left'?'6%':titlePosition?.value==='bottom-right'?'auto':'0';overlay.style.right=titlePosition?.value==='bottom-right'?'6%':'0';}
  overlayText?.addEventListener('input',updateOverlay);[titleSize,titleColor,titlePosition,titleStart,titleEnd,$('titleAnimation')].forEach(el=>el?.addEventListener('input',updateOverlay));
  function filterString(){const b=Number(brightness?.value||100),c=Number(contrast?.value||100),s=Number(saturation?.value||100);const p=preset?.value||'none';let extra='';if(p==='cinema')extra=' hue-rotate(8deg)';if(p==='warm')extra=' sepia(.18) saturate(1.12)';if(p==='mono')extra=' grayscale(1)';if(p==='vivid')extra=' saturate(1.35) contrast(1.08)';return `brightness(${b}%) contrast(${c}%) saturate(${s}%)${extra}`;}
  function applyAdjustments(){video.style.filter=filterString();const r=Number(rotation?.value||0),f=flip?.value||'none';video.style.transform=`rotate(${r}deg) scale(${f==='horizontal'?-1:1},${f==='vertical'?-1:1})`;if(stage&&aspect?.value&&aspect.value!=='source')stage.style.aspectRatio=aspect.value.replace(':',' / ');else if(stage)stage.style.aspectRatio='16 / 9';['brightness','contrast','saturation'].forEach(k=>{const el=$(k+'Control'),lab=$(k+'Label');if(el&&lab)lab.textContent=el.value+'%';});exportBlob=null;if(saveBtn)saveBtn.disabled=true;}
  [brightness,contrast,saturation,preset,fit,rotation,flip,aspect,resolution,fps,quality].forEach(el=>el?.addEventListener('input',()=>{applyAdjustments();updateOverlay();}));
  preset?.addEventListener('change',applyAdjustments);fit?.addEventListener('change',()=>{video.style.objectFit=fit.value;});
  titleStart?.addEventListener('input',()=>{if(titleStartLabel)titleStartLabel.textContent=fmt(Number(titleStart.value));});
  titleEnd?.addEventListener('input',()=>{if(titleEndLabel)titleEndLabel.textContent=Number(titleEnd.value)>=video.duration?'End':fmt(Number(titleEnd.value));});
  titleSize?.addEventListener('input',()=>{if(titleSizeLabel)titleSizeLabel.textContent=titleSize.value+'%';});
  $('resetAdjustments')?.addEventListener('click',()=>{if(brightness)brightness.value=100;if(contrast)contrast.value=100;if(saturation)saturation.value=100;if(preset)preset.value='none';if(fit)fit.value='contain';if(rotation)rotation.value='0';if(flip)flip.value='none';if(aspect)aspect.value='source';if(resolution)resolution.value='source';if(fps)fps.value='30';if(quality)quality.value='5000000';if(titleSize)titleSize.value='5';if(titleColor)titleColor.value='#ffffff';if(titlePosition)titlePosition.value='bottom';if(titleStart)titleStart.value='0';if(titleEnd)titleEnd.value=video.duration||100;video.style.objectFit='contain';applyAdjustments();updateOverlay();say('All adjustments reset.');});
  overlayText?.addEventListener('input',()=>{const clip=$('titleClip');if(clip)clip.style.opacity=overlayText.value.trim()?1:.35;});
  $('projectName')?.addEventListener('input',e=>{videoName=e.target.value.trim()||'Untitled edit';});
  async function makeExport(){
    if(!clips.length)throw new Error('Add at least one video clip before exporting.');
    if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw new Error('This browser does not support in-browser video export. Use the latest Chrome or Edge.');
    const sequence=clips.filter(c=>c.file&&Number(c.end)-Number(c.start)>=.1);
    if(!sequence.length)throw new Error('Your timeline has no clips with a valid trim range.');
    const firstProbe=document.createElement('video');firstProbe.preload='metadata';firstProbe.muted=true;
    const firstUrl=URL.createObjectURL(sequence[0].file);firstProbe.src=firstUrl;
    await new Promise((resolve,reject)=>{firstProbe.onloadedmetadata=resolve;firstProbe.onerror=()=>reject(new Error('The first timeline clip could not be decoded.'));});
    const sourceW=firstProbe.videoWidth||1280,sourceH=firstProbe.videoHeight||720;URL.revokeObjectURL(firstUrl);firstProbe.remove();
    const rot=Number(rotation?.value||0),swapped=rot===90||rot===270,aspectValue=aspect?.value||'source';
    const ratio=aspectValue==='source'?(swapped?sourceH/sourceW:sourceW/sourceH):(()=>{const [w,h]=aspectValue.split(':').map(Number);return w/h;})();
    const maxH=Number(resolution?.value||0);let h=maxH||Math.min(1080,swapped?sourceW:sourceH);let w=Math.round(h*ratio);if(w%2)w++;if(h%2)h++;
    const canvas=document.createElement('canvas');canvas.width=Math.max(2,w);canvas.height=Math.max(2,h);const ctx=canvas.getContext('2d');
    const frameRate=Number($('fpsControl')?.value||30),videoStream=canvas.captureStream(frameRate),audioCtx=new (window.AudioContext||window.webkitAudioContext)(),mix=audioCtx.createMediaStreamDestination();
    const combined=new MediaStream([...videoStream.getVideoTracks(),...mix.stream.getAudioTracks()]);
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw new Error('No supported WebM encoder was found.');
    const recorder=new MediaRecorder(combined,{mimeType:mime,videoBitsPerSecond:Number(quality?.value||5000000)}),chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error('The browser encoder stopped unexpectedly.'));});
    const objectUrls=[],players=[],audioPlayers=[];let timelinePosition=0;
    const totalDuration=sequence.reduce((sum,c)=>sum+(c.end-c.start)/Math.max(.1,Number(c.speed||1)),0);
    const title=overlayText?.value?.trim()||'',titleFrom=Number(titleStart?.value||0),titleTo=Number(titleEnd?.value||totalDuration),titleAnim=$('titleAnimation')?.value||'none';
    function keyframedValues(c,t){const base={brightness:Number(brightness?.value||100),contrast:Number(contrast?.value||100),saturation:Number(saturation?.value||100),rotation:rot};const keys=(c.keyframes||[]).slice().sort((a,b)=>a.time-b.time);if(!keys.length)return base;let a=keys[0],b=keys[keys.length-1];for(const k of keys){if(k.time<=t)a=k;if(k.time>=t){b=k;break;}}const p=b.time>a.time?Math.max(0,Math.min(1,(t-a.time)/(b.time-a.time))):0;for(const k of Object.keys(base))base[k]=Number(a[k]??base[k])+(Number(b[k]??base[k])-Number(a[k]??base[k]))*p;return base;}
    function drawFrame(v,c,localTime,globalTime,transitionAlpha=1){
      ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);if(!v||v.readyState<2)return;
      const values=keyframedValues(c,localTime),mirror=flip?.value||'none',r=values.rotation,swap=r===90||r===270,rw=swap?v.videoHeight:v.videoWidth,rh=swap?v.videoWidth:v.videoHeight;
      const scale=(fit?.value||'contain')==='cover'?Math.max(canvas.width/rw,canvas.height/rh):Math.min(canvas.width/rw,canvas.height/rh);
      const dw=v.videoWidth*scale,dh=v.videoHeight*scale;ctx.save();ctx.globalAlpha=transitionAlpha;ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(r*Math.PI/180);ctx.scale(mirror==='horizontal'?-1:1,mirror==='vertical'?-1:1);
      let extra='';const p=preset?.value||'none';if(p==='cinema')extra=' hue-rotate(8deg)';if(p==='warm')extra=' sepia(.18) saturate(1.12)';if(p==='mono')extra=' grayscale(1)';if(p==='vivid')extra=' saturate(1.35) contrast(1.08)';ctx.filter=`brightness(${values.brightness}%) contrast(${values.contrast}%) saturate(${values.saturation}%)${extra}`;ctx.drawImage(v,-dw/2,-dh/2,dw,dh);ctx.filter='none';ctx.restore();
      if(title&&globalTime>=titleFrom&&globalTime<=titleTo){const span=Math.max(.01,titleTo-titleFrom),edge=Math.min(.4,span/2),progress=Math.max(0,Math.min(1,(globalTime-titleFrom)/edge,(titleTo-globalTime)/edge));let alpha=titleAnim==='fade'?progress:1,offset=titleAnim==='slide'?(1-Math.min(1,(globalTime-titleFrom)/.35))*canvas.height*.08:0,scaleTitle=titleAnim==='pop' ? (.75+.25*Math.min(1,(globalTime-titleFrom)/.25)) : 1;const size=Math.max(22,Math.round(canvas.width*Number(titleSize?.value||5)/100)),pos=titlePosition?.value||'bottom';const x=pos==='bottom-left'?canvas.width*.06:pos==='bottom-right'?canvas.width*.94:canvas.width/2,y=(pos==='top'?canvas.height*.1:pos==='center'?canvas.height/2:canvas.height*.9)+offset;ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(scaleTitle,scaleTitle);ctx.font=`700 ${size}px Arial,sans-serif`;ctx.textBaseline='middle';ctx.textAlign=pos==='bottom-left'?'left':pos==='bottom-right'?'right':'center';ctx.fillStyle=titleColor?.value||'#fff';ctx.strokeStyle='rgba(0,0,0,.82)';ctx.lineWidth=Math.max(3,size*.12);ctx.strokeText(title,0,0,canvas.width*.88);ctx.fillText(title,0,0,canvas.width*.88);ctx.restore();}
    }
    try{
      await audioCtx.resume();
      // Imported soundtrack lanes are mixed together through Web Audio and recorded with the picture.
      for(const item of audioItems){const a=new Audio();const url=URL.createObjectURL(item.file);objectUrls.push(url);a.src=url;a.preload='auto';a.loop=false;const src=audioCtx.createMediaElementSource(a),gain=audioCtx.createGain();src.connect(gain);gain.connect(mix);const start=audioCtx.currentTime,vol=Math.max(0,Math.min(1,Number(item.volume??.8)));gain.gain.setValueAtTime(0,start);const fi=Math.max(0,Number(item.fadeIn||0));if(fi){gain.gain.linearRampToValueAtTime(vol,start+fi);}else gain.gain.setValueAtTime(vol,start);a.onloadedmetadata=()=>{const fo=Math.max(0,Number(item.fadeOut||0));if(fo&&Number.isFinite(a.duration)&&a.duration>fo){gain.gain.setValueAtTime(vol,start+Math.max(0,a.duration-fo));gain.gain.linearRampToValueAtTime(0,start+a.duration);}};audioPlayers.push({a,gain});}
      for(const {a} of audioPlayers){await new Promise((resolve,reject)=>{if(a.readyState>=1)return resolve();a.addEventListener('loadedmetadata',resolve,{once:true});a.addEventListener('error',()=>reject(new Error('An imported audio track could not be decoded.')),{once:true});});}
      for(let i=0;i<sequence.length;i++){
        const c=sequence[i],v=document.createElement('video'),url=URL.createObjectURL(c.file);objectUrls.push(url);v.preload='auto';v.playsInline=true;v.src=url;players.push(v);
        await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=()=>reject(new Error(`Could not decode timeline clip: ${c.name}`));});
        const start=Math.max(0,Number(c.start)||0),end=Math.min(v.duration,Number(c.end)||v.duration);if(end-start<.1)continue;
        {try{const source=audioCtx.createMediaElementSource(v),gain=audioCtx.createGain();source.connect(gain);gain.connect(mix);gain.gain.value=1;}catch(err){console.warn('Clip audio routing unavailable:',err);}}
        v.muted=false;v.playbackRate=Math.max(.1,Number(c.speed||1));
        if(Math.abs(v.currentTime-start)>.02){await new Promise((resolve,reject)=>{const done=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error(`Could not seek in ${c.name}.`));},cleanup=()=>{clearTimeout(timer);v.removeEventListener('seeked',done);v.removeEventListener('error',fail);},timer=setTimeout(()=>{cleanup();reject(new Error(`Timed out seeking in ${c.name}.`));},10000);v.addEventListener('seeked',done,{once:true});v.addEventListener('error',fail,{once:true});v.currentTime=start;});}
        const duration=(end-start)/v.playbackRate,transitionIn=i>0?(sequence[i-1].transition==='fade'?.5:sequence[i-1].transition==='fade1'?1:sequence[i-1].transition==='fade15'?1.5:0):0,transitionOut=c.transition==='fade'?.5:c.transition==='fade1'?1:c.transition==='fade15'?1.5:0;
        const clipStart=timelinePosition;if(i===0){recorder.start(250);await Promise.all(audioPlayers.map(({a})=>a.play()));}await v.play();
        await new Promise((resolve,reject)=>{let done=false;const finish=()=>{if(done)return;done=true;v.pause();resolve();};const tick=()=>{if(done)return;const elapsed=(v.currentTime-start)/v.playbackRate;timelinePosition=clipStart+elapsed;const fadeIn=transitionIn?Math.min(1,elapsed/transitionIn):1,fadeOut=transitionOut?Math.max(0,Math.min(1,(duration-elapsed)/transitionOut)):1;drawFrame(v,c,v.currentTime,timelinePosition,Math.min(fadeIn,fadeOut));if(elapsed>=duration-.015||v.ended)finish();else requestAnimationFrame(tick);};v.addEventListener('error',()=>{if(!done){done=true;reject(new Error(`Playback failed for ${c.name}.`));}},{once:true});tick();});
        timelinePosition=clipStart+duration;drawFrame(v,c,end,timelinePosition,1);v.pause();
      }
      // Let audio fade-outs finish exactly at the project boundary.
      const remaining=Math.max(0,totalDuration-timelinePosition);if(remaining>0)await new Promise(r=>setTimeout(r,remaining*1000));
      audioPlayers.forEach(({a})=>a.pause());recorder.stop();await stopped;
      return new Blob(chunks,{type:'video/webm'});
    }finally{
      players.forEach(v=>{v.pause();v.removeAttribute('src');v.load();});audioPlayers.forEach(({a})=>{a.pause();a.removeAttribute('src');});combined.getTracks().forEach(t=>t.stop());videoStream.getTracks().forEach(t=>t.stop());await audioCtx.close().catch(()=>{});objectUrls.forEach(u=>URL.revokeObjectURL(u));
    }
  }
  exportBtn?.addEventListener('click',async()=>{if(isExporting)return;isExporting=true;exportBtn.disabled=true;saveBtn.disabled=true;say(`Rendering ${clips.length} video clip(s) and ${audioItems.length} audio track(s)… keep this tab open.`);try{exportBlob=await makeExport();const url=URL.createObjectURL(exportBlob);const a=document.createElement('a');a.href=url;a.download=`${(videoName||'vyra-edit').replace(/[^a-z0-9-_]+/gi,'-')}.webm`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);saveBtn.disabled=true;fetch('/api/public-config').then(r=>r.json()).then(cfg=>{if(!cfg.public_mode)saveBtn.disabled=false;});say('Export complete. Your WebM has been downloaded.');}catch(err){say(err.message,true);}finally{isExporting=false;exportBtn.disabled=false;}});
  saveBtn?.addEventListener('click',async()=>{if(!exportBlob)return say('Export the edited video first.',true);saveBtn.disabled=true;say('Saving exported video to My Creations…');try{const data=new FormData();data.append('video',exportBlob,`${videoName||'vyra-edit'}.webm`);data.append('name',videoName||'Untitled edit');data.append('duration',clips.reduce((n,c)=>n+(c.end-c.start)/Math.max(.1,Number(c.speed||1)),0));const r=await fetch('/api/projects',{method:'POST',body:data});const result=await r.json();if(!r.ok)throw new Error(result.detail||'Could not save project.');say('Saved successfully. Open My Creations to preview, download or delete it.');}catch(err){say(err.message,true);}finally{saveBtn.disabled=false;}});
  document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select'))return;if(e.code==='Space'){e.preventDefault();$('playPause')?.click();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='e'){e.preventDefault();exportBtn?.click();}});
  window.addEventListener('beforeunload',()=>{if(sourceUrl)URL.revokeObjectURL(sourceUrl);});
}

// VYRA creative-tool handoff: transfer a locally composed prompt into the studio.
(() => { try { const value = sessionStorage.getItem('vyraPrefillPrompt'); if (!value) return; const field = document.getElementById('prompt'); if (field) { field.value = value; field.dispatchEvent(new Event('input', {bubbles:true})); sessionStorage.removeItem('vyraPrefillPrompt'); field.scrollIntoView({behavior:'smooth',block:'center'}); } } catch (_) { /* Storage may be unavailable in restricted browser contexts. */ } })();
