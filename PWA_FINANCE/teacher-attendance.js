(function(){
  const originalRenderOperations=window.renderOperations;
  if(typeof originalRenderOperations!=='function')return;
  const escValue=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const today=()=>new Date().toISOString().slice(0,10);
  let teachers=[];
  let scanStream=null;
  function stopScan(){if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}const v=document.querySelector('#teacherAttendanceVideo');if(v){v.srcObject=null;v.hidden=true}}
  function selectedCodes(){return [...document.querySelectorAll('.teacher-presence-check:checked')].map(x=>x.value)}
  function renderTeacherRows(){
    const box=document.querySelector('#teacherPresenceList');if(!box)return;
    const q=(document.querySelector('#teacherPresenceSearch')?.value||'').trim().toLowerCase();
    box.innerHTML=teachers.filter(t=>`${t.name} ${t.code} ${t.id}`.toLowerCase().includes(q)).map(t=>`<label class="teacher-presence-row"><input class="teacher-presence-check" type="checkbox" value="${escValue(t.code||t.id)}"><span><strong>${escValue(t.name)}</strong><small>${escValue(t.code||t.id)}</small></span></label>`).join('')||'<div class="empty">Aucun enseignant actif trouvé.</div>';
  }
  async function loadTeachers(){
    const box=document.querySelector('#teacherPresenceList');if(!box)return;
    try{if(!financePaired()&&Array.isArray(state.teachers)&&state.teachers.length){teachers=state.teachers;renderTeacherRows();return}const d=await financeRequest('/reference/snapshot','GET',null,null,null,[['section','teachers'],['limit','500']]);teachers=d.items||[];renderTeacherRows()}catch(e){if(Array.isArray(state.teachers)&&state.teachers.length){teachers=state.teachers;renderTeacherRows();return}box.innerHTML=`<div class="notice warn">Impossible de charger les enseignants : ${escValue(e.message)}</div>`}
  }
  async function scanTeacher(){
    const video=document.querySelector('#teacherAttendanceVideo'),status=document.querySelector('#teacherPresenceStatus');
    if(!video)return;
    try{
      if(!('BarcodeDetector'in window))throw Error('Scanner indisponible : utilisez les cases à cocher.');
      stopScan();scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});video.hidden=false;video.srcObject=scanStream;status.textContent='Présentez la carte QR de l’enseignant.';
      const detector=new BarcodeDetector({formats:['qr_code']});
      const loop=async()=>{if(!scanStream)return;try{const codes=await detector.detect(video);if(codes[0]?.rawValue){const raw=codes[0].rawValue.trim();let p;try{p=JSON.parse(raw)}catch{}const code=String(p?.code||p?.teacherCode||p?.teacher_id||p?.id||raw).trim();const t=teachers.find(x=>String(x.code||'').toUpperCase()===code.toUpperCase()||String(x.id||'').toUpperCase()===code.toUpperCase());stopScan();if(t){const input=[...document.querySelectorAll('.teacher-presence-check')].find(x=>x.value===String(t.code||t.id));if(input)input.checked=true;status.textContent=`${t.name} sélectionné.`;if(navigator.vibrate)navigator.vibrate(80)}else status.textContent='Carte enseignant inconnue dans la liste active.';return}}catch{}requestAnimationFrame(loop)};requestAnimationFrame(loop);
    }catch(e){stopScan();status.textContent=e.message}
  }
  async function submitTeacherPresence(){
    const msg=document.querySelector('#teacherPresenceStatus'),codes=selectedCodes();if(!codes.length){msg.textContent='Sélectionnez ou scannez au moins un enseignant.';return}
    try{if(financePaired()&&!state.config.financeUserId){const code=prompt('Code opérateur ELIMU Finance :');if(!code)throw Error('Connexion opérateur annulée.');await loginFinance(code)}
      const day=today(),existing=new Set((state.queue||[]).filter(x=>x.type==='PRESENCE_ENSEIGNANT'&&String(x.executedAtDevice||'').slice(0,10)===day).map(x=>String(x.payload?.teacherCode||'')));
      const fresh=codes.filter(code=>!existing.has(String(code)));if(!fresh.length){msg.textContent='Ces enseignants sont déjà en attente de pointage pour aujourd’hui.';return}
      if(!financePaired()){const c=state.config||{};const r=await fetch(String(c.supabaseUrl||'').replace(/\/$/,'')+'/functions/v1/portal-api',{method:'POST',headers:{'Content-Type':'application/json',apikey:c.supabaseToken||''},body:JSON.stringify({action:'mobileTeacherAttendancePush',mobileToken:c.mobilePwaToken||'',records:fresh.map(code=>({recordId:crypto.randomUUID(),teacherCode:code,date:day,status:'PRESENT'}))})});const d=await r.json();if(!r.ok||d.ok===false)throw Error(d.message||d.error||'Envoi Supabase refusé');if(navigator.vibrate)navigator.vibrate(50);msg.textContent=`${d.accepted||fresh.length} présence(s) envoyée(s) à Supabase.`;render();return}
      fresh.forEach(code=>{const op={operationId:crypto.randomUUID(),sequence:Number(state.config.nextSequence||1),type:'PRESENCE_ENSEIGNANT',userId:state.config.financeUserId,executedAtDevice:new Date().toISOString(),payload:{teacherCode:code},summary:`Présence enseignant · ${code}`};state.config.nextSequence=op.sequence+1;state.queue=(state.queue||[]).concat(op)});save();if(navigator.vibrate)navigator.vibrate(50);msg.textContent=`${fresh.length} présence(s) enregistrée(s) localement.`;try{await pushQueue();msg.textContent='Présence(s) envoyée(s) au PC.'}catch(e){msg.textContent=`Conservée(s) localement : ${e.message}`}render();
    }catch(e){msg.textContent=e.message}
  }
  window.renderOperations=function(){originalRenderOperations();const host=document.createElement('section');host.className='card';host.id='teacherPresenceCard';host.innerHTML='<h2>Présence des enseignants</h2><p class="helper">Scannez la carte enseignant ou cochez son nom. Le PC reste l’autorité et bloque les doublons du même jour.</p><div class="actions"><button class="button button-gold" type="button" id="scanTeacherPresence">Scanner carte enseignant</button><button class="button button-primary" type="button" id="saveTeacherPresence">Enregistrer les présences</button></div><video id="teacherAttendanceVideo" class="pairing-video" autoplay muted playsinline hidden></video><input id="teacherPresenceSearch" class="input" type="search" placeholder="Rechercher un enseignant" style="margin-top:12px"><div id="teacherPresenceList" class="teacher-presence-list"></div><div id="teacherPresenceStatus" class="helper" style="margin-top:12px"></div>';
    document.querySelector('#app')?.appendChild(host);document.querySelector('#scanTeacherPresence')?.addEventListener('click',scanTeacher);document.querySelector('#saveTeacherPresence')?.addEventListener('click',submitTeacherPresence);document.querySelector('#teacherPresenceSearch')?.addEventListener('input',renderTeacherRows);loadTeachers();
  };
})();
