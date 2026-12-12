// A signature is an immutable snapshot of the version its owner approved.
// Later book edits keep the latest active snapshot visible, with its version
// disclosed, rather than silently treating it as a fresh approval.
export function latestApproval(approvals,slot,currentVersion,currentDigest=''){
  return (approvals||[])
    .filter(item=>!item.revoked_at&&item.slot_id===slot.id&&(!item.book_kind||item.book_kind===slot.book_kind)
      &&item.signer_user_id===slot.signer_user_id&&item.display_name===slot.display_name
      &&item.position_title===slot.position_title&&Number(item.draft_version)<=Number(currentVersion)
      &&(Number(item.draft_version)!==Number(currentVersion)||!currentDigest||item.draft_sha256===currentDigest))
    .sort((a,b)=>Number(b.draft_version)-Number(a.draft_version)||String(b.approved_at).localeCompare(String(a.approved_at)))[0]||null;
}

export function bookEditHistory(activity,book){
  const kind=book==='summary'?'summaryDrafts':'bookDrafts';
  const id=book==='summary'?'rsa-summary':'rsa-proposal';
  return (activity||[]).filter(item=>(item.kind||item.recordKind)===kind&&item.recordId===id
    &&item.action==='UPDATE'&&Number(item.after?.version||item.afterVersion||0)>1)
    .map(item=>({kind:'edited',draft_version:Number(item.after?.version||item.afterVersion),
      actor_user_id:item.actor,occurred_at:item.time||item.updated_at,id:item.id}));
}
