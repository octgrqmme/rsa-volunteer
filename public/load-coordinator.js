// Private, in-memory reads only. Writes and Realtime events invalidate tables.
export function createReadCache({ttl=20000,now=()=>Date.now(),limit=128}={}){
  const entries=new Map();
  return {
    get(table,key,scope,load){
      const id=JSON.stringify([scope,table,key]),old=entries.get(id);
      if(old&&(old.pending||old.expires>now()))return old.promise;
      const entry={table,pending:true,expires:0,promise:null};
      entry.promise=Promise.resolve().then(load).then(value=>{entry.pending=false;entry.expires=now()+ttl;return value;},error=>{if(entries.get(id)===entry)entries.delete(id);throw error;});
      entries.set(id,entry);
      if(entries.size>limit){for(const [key,item] of entries){if(!item.pending&&key!==id){entries.delete(key);break;}}}
      return entry.promise;
    },
    invalidate(table){for(const [key,entry] of entries)if(!table||entry.table===table)entries.delete(key);},
    clear(){entries.clear();}
  };
}

// A refresh during an existing read waits for one follow-up read. All callers
// resolve only after that latest read, so a successful save cannot show old data.
export function coalesceRefresh(work){
  let running=null,again=false;
  return function refresh(){
    again=true;
    if(!running){
      running=(async()=>{do{again=false;await work();}while(again);})();
      running=running.finally(()=>{running=null;});
    }
    return running;
  };
}

// Batch live events without repeatedly rebuilding the page. A hidden tab keeps
// one pending refresh and catches up when it becomes visible again.
export function createRealtimeRefreshScheduler(refresh,{delay=1200,minInterval=5000,visible=()=>!document.hidden,now=()=>Date.now(),setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let timer=null,pending=false,lastRun=-Infinity;
  const flush=()=>{
    timer=null;
    if(!pending||!visible())return;
    pending=false;lastRun=now();
    refresh();
  };
  const schedule=()=>{
    pending=true;
    if(!visible()||timer!==null)return;
    timer=setTimer(flush,Math.max(delay,minInterval-(now()-lastRun)));
  };
  return {
    schedule,
    resume(){if(pending)schedule();},
    cancel(){if(timer!==null)clearTimer(timer);timer=null;pending=false;}
  };
}
