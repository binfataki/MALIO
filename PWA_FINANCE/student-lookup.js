(function(){
  const original=window.drawOperationFields;
  if(typeof original!=='function')return;
  let records=[];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const render=()=>{
    const box=document.querySelector('#financeStudentResults'),input=document.querySelector('#financeStudentSearch');
    if(!box||!input)return;
    const q=input.value.trim().toLowerCase();
    if(!q){box.innerHTML='<div class="empty">Saisissez un nom, un matricule ou une classe.</div>';return}
    const rows=records.filter(s=>`${s.name||s.fullName||''} ${s.matricule||s.code||''} ${s.className||s.class||''}`.toLowerCase().includes(q)).slice(0,25);
    box.innerHTML=rows.map(s=>`<button type="button" class="finance-student-result" data-id="${esc(s.id||s.matricule||s.code)}"><strong>${esc(s.name||s.fullName||'')}</strong><small>${esc(s.matricule||s.code||s.id||'')} · ${esc(s.className||s.class||'')}</small></button>`).join('')||'<div class="empty">Aucun résultat correspondant.</div>';
    box.querySelectorAll('[data-id]').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.id;const target=document.querySelector('#studentId');if(target){target.value=id;target.dispatchEvent(new Event('input',{bubbles:true}))}input.value=btn.querySelector('strong').textContent;box.innerHTML=`<div class="notice">Élève sélectionné : ${esc(id)}</div>`}))
  };
  const load=async(section)=>{const cached=section==='students'?state.students:state.teachers;if(!financePaired()&&Array.isArray(cached)&&cached.length){records=cached;render();return}try{const d=await financeRequest('/reference/snapshot','GET',null,null,null,[['section',section],['limit','500']]);records=d.items||[];render()}catch(e){if(Array.isArray(cached)&&cached.length){records=cached;render();return}const box=document.querySelector('#financeStudentResults');if(box)box.innerHTML=`<div class="notice warn">Recherche indisponible : ${esc(e.message)}</div>`}};
  window.drawOperationFields=function(){original();const type=document.querySelector('#opType')?.value;const isStudent=type==='PAIEMENT';const isTeacher=type==='SALAIRE';if(!isStudent&&!isTeacher)return;const target=document.querySelector(isStudent?'#studentId':'#teacherId');if(!target||document.querySelector('#financeStudentLookup'))return;const wrap=document.createElement('div');wrap.id='financeStudentLookup';wrap.className='finance-student-lookup';wrap.innerHTML=`<label for="financeStudentSearch">Rechercher un ${isStudent?'élève':'enseignant'}</label><input id="financeStudentSearch" class="input" type="search" placeholder="Nom, ${isStudent?'matricule':'code'} ou classe"><div id="financeStudentResults" class="finance-student-results"><div class="empty">Saisissez un critère pour rechercher.</div></div>`;target.closest('.field')?.before(wrap);document.querySelector('#financeStudentSearch').addEventListener('input',render);load(isStudent?'students':'teachers')};
})();

// Les frais viennent de Supabase et sont placés avant le montant.
(function(){
  const previous=window.drawOperationFields;
  if(typeof previous!=='function')return;
  window.drawOperationFields=function(){
    previous();
    if(document.querySelector('#opType')?.value!=='PAIEMENT')return;
    const select=document.querySelector('#feeType');
    if(!select)return;
    const fees=Array.isArray(state.fees)&&state.fees.length?state.fees:[{id:'SCOLARITE',label:'Frais scolaires'}];
    select.innerHTML=fees.map(f=>`<option value="${esc(f.id)}">${esc(f.label)}</option>`).join('');
    const field=select.closest('.field'), amount=document.querySelector('#amount')?.closest('.field');
    if(field&&amount)amount.parentElement.insertBefore(field,amount);
    select.addEventListener('change',()=>{
      const id=select.value;
      select.dataset.ancillaryFeeId=id==='SCOLARITE'?'':id;
    });
  };
})();
