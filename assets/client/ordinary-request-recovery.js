'use strict';
(function(root){
 const ordinary=root.ThurayaOrdinaryStaging;ordinary.requireReady();
 // User action only. Resume may execute the originally approved request if its
 // commit never happened; it is never described as read-only status checking.
 async function resumeReview(target){
  const transport=root.ThurayaLocalReviewedEdit;if(!transport?.resumePending)throw Error('Saved review recovery unavailable.');
  if(!root.confirm('Resume the original saved reviewed change? If it has not committed, this may complete that exact edit. No new selection will be submitted.'))return null;
  return transport.resumePending(target);
 }
 async function resumeStaff(kind){
  if(!root.confirm('Resume the original saved '+kind+' booking? If it has not committed, this may complete that exact booking.'))return null;
  return root.ThurayaLocalStaffBooking.resumePending(kind);
 }
 async function resumeClient(kind){if(!root.confirm('Resume your original saved '+kind+' booking? If it has not committed, this may complete that exact booking.'))return null;return root.ThurayaTrustedClientBooking.resumePending(kind);}
 async function resumeWorker(id){if(!root.confirm('Resume the original saved scheduled activation? If it has not committed and is now due, the designated server worker may publish that exact draft.'))return null;return root.ThurayaFirstActivationWorker.resume(id);}
 const wrapped=new Set();
 function wrapReviews(){for(const name of ['editAppointment','thOpenExpectedTodayQuickEdit','thOpenExpectedTodayQuickEditV4','thStaffQuickEditAppointment','cancelAppointment']){const current=root[name];if(typeof current!=='function'||wrapped.has(current))continue;const wrappedCall=async function(id,...rest){if(root.ThurayaLocalReviewedEdit?.pendingTargets().includes(String(id))){try{const result=await resumeReview(String(id));if(!result)return;if(name==='cancelAppointment'){root.alert('Original saved change confirmed. Refresh the appointment to see its persisted state.');return result;}}catch(e){root.alert('Saved review remains unconfirmed. '+e.message);return;}}return current.call(this,id,...rest);};wrapped.add(wrappedCall);root[name]=wrappedCall;}}
 function mountBookingRecovery(host) {
  const panel=root.document.createElement('section');
  panel.hidden=true;
  panel.setAttribute('aria-label','Booking recovery');
  Object.assign(panel.style,{
   position:'fixed',right:'1rem',bottom:'1rem',zIndex:'10000',width:'min(30rem, calc(100% - 2rem))',
   maxHeight:'55vh',overflow:'auto',padding:'1rem',background:'#fff',color:'#24201b',
   border:'1px solid #806e59',borderRadius:'.75rem',boxShadow:'0 .25rem 1rem #0003'
  });
  host.appendChild(panel);
  let actor=ordinary.sessionUid(), notice='', busy=false;
  const checked=new Map();
  const button=(name,action)=>{
   const control=root.document.createElement('button');
   control.type='button';
   control.textContent=name;
   control.disabled=busy;
   control.addEventListener('click',action);
   return control;
  };
  const addText=(parent,tag,value)=>{
   const item=root.document.createElement(tag);
   item.textContent=value;
   parent.appendChild(item);
   return item;
  };
  function refreshBookings(){
   if(ordinary.sessionUid()!==actor){actor=ordinary.sessionUid();checked.clear();notice='';}
   const staff=root.ThurayaLocalStaffBooking,client=root.ThurayaTrustedClientBooking;
   const rows=[
    ...(staff?.pendingKinds()||[]).map(kind=>({kind,api:staff,side:'staff',resume:resumeStaff,actor})),
    ...(client?.pendingKinds()||[]).map(kind=>({kind,api:client,side:'client',resume:resumeClient,actor}))
   ];
   panel.replaceChildren();
   panel.hidden=!rows.length&&!notice;
   if(panel.hidden)return;
   addText(panel,'h3','Booking recovery');
   if(notice){const output=addText(panel,'p',notice);output.setAttribute('role','status');}
   if(rows.length)addText(panel,'p','Check the saved request before booking the same visit again.');
   else panel.appendChild(button('Dismiss',()=>{notice='';refreshBookings();}));
   for(const row of rows){
    const key=row.side+':'+row.kind, entry=root.document.createElement('div');
    addText(entry,'strong',row.kind==='group'?'Saved group booking':'Saved individual booking');
    const known=checked.get(key);
    if(known?.schedule)addText(entry,'div','Original appointment time: '+known.schedule);
    const controls=root.document.createElement('div');
    Object.assign(controls.style,{display:'flex',flexWrap:'wrap',gap:'.45rem',margin:'.4rem 0'});
    if(row.api.recoverPending){
     controls.appendChild(button('Check saved booking',()=>act(row,key,'status')));
     if(known?.unresolved&&row.api.canRetire?.(row.kind)){
      controls.appendChild(button('Close unbooked request',()=>act(row,key,'retire')));
     }
    }
    controls.appendChild(button('Resume original '+row.kind+' booking',()=>act(row,key,'resume')));
    entry.appendChild(controls);
    panel.appendChild(entry);
   }
  }
  async function act(row,key,action){
   if(busy||ordinary.sessionUid()!==row.actor)return;
   busy=true;
   refreshBookings();
   const expectedActor=actor,previous=checked.get(key);
   try{
    const {api,kind}=row;
    const saved=api.describePending?await api.describePending(kind):null;
    ordinary.requireSession(expectedActor);
    let result;
    if(action==='resume'){
     if(saved){
      const time=saved.schedule?' for '+saved.schedule:'';
      if(!root.confirm('Resume this original booking'+time+'? If it has not committed, this may complete that exact booking.'))return;
      result=await api.resumePending(kind,saved.requestId);
     }else result=await row.resume(kind);
    }else if(action==='retire'){
     if(!previous?.unresolved||previous.requestId!==saved?.requestId)throw Error('Check the saved request again.');
     if(!root.confirm('Close this original unbooked request? If it already committed, the booking will be kept and shown.'))return;
     result=await api.recoverPending(kind,'retire',saved.requestId);
    }else result=await api.recoverPending(kind,'status',saved?.requestId);
    ordinary.requireSession(expectedActor);
    if(!result)return;
    if(result.outcome==='BOOKING_UNRESOLVED'){
     checked.set(key,{...saved,unresolved:true});
     notice='No final booking outcome is recorded yet. The original request is still protected.';
    }else{
     checked.delete(key);
     if(result.outcome==='COMMITTED'){
      notice='Original booking confirmed. Appointment '+(result.appointmentIds.length>1?'IDs: ':'ID: ')+result.appointmentIds.join(', ')+'.';
     }else if(result.outcome==='NOT_COMMITTED_STALE_REVIEW'||result.outcome==='NOT_COMMITTED_RETIRED'){
      notice='The original request did not create a booking. Review current availability before booking.';
     }else notice='Original booking confirmed. Refresh the booking view to see it.';
    }
   }catch{
    try{
     ordinary.requireSession(expectedActor);
     notice='The original outcome could not be confirmed. Check the saved request before booking the same visit.';
    }catch{notice='';}
   }finally{busy=false;refreshBookings();}
  }
  root.addEventListener('thuraya-booking-recovery-changed',refreshBookings);
  root.addEventListener('storage',event=>{
   if(event.key===null||event.key?.startsWith('thuraya.ordinary.staff-booking.')||
      event.key?.startsWith('thuraya.ordinary.client-booking.'))refreshBookings();
  });
  return refreshBookings;
 }
 function mount(){
  const host=root.document?.body;if(!host||root.document.getElementById('thurayaOrdinaryPendingRequests'))return;
  const box=root.document.createElement('aside');box.id='thurayaOrdinaryPendingRequests';box.setAttribute('aria-live','polite');host.appendChild(box);
  const refreshBookings=mountBookingRecovery(host);
  function refresh(){refreshBookings();const actor=ordinary.sessionUid(),reviews=actor?(root.ThurayaLocalReviewedEdit?.pendingTargets()||[]):[],worker=actor?(root.ThurayaFirstActivationWorker?.pending()||[]):[];box.replaceChildren();
   for(const [kind,value,label]of [...reviews.map(id=>['review',id,'Resume original reviewed change']),...worker.map(id=>['worker',id,'Resume original scheduled activation'])]){const button=root.document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',async()=>{button.disabled=true;try{const result=kind==='worker'?await resumeWorker(value):await resumeReview(value);if(result){root.alert('Original request confirmed. Refresh the relevant record to see the persisted result.');refresh();}}catch(e){root.alert('Saved request remains unconfirmed. '+e.message);}finally{button.disabled=false;}});box.appendChild(button);}
  }
  refresh();root.firebase.auth().onAuthStateChanged(()=>{refresh();wrapReviews();});box.addEventListener('pointerenter',refresh);
 }
 root.ThurayaOrdinaryRequestRecovery=Object.freeze({resumeReview,resumeStaff,resumeClient,resumeWorker,wrapReviews,mount});
 if(root.document?.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>{wrapReviews();mount();});else{wrapReviews();mount();}
})(window);
