/* In-memory, account-scoped synchronization. No messages or tokens are persisted on the device. */
(function(root){
 root.ParallelCommunityStore=function(){
  let owner=null,version=0;const data={nearby:[],world:[],inbox:[],meetings:[],friends:[],requests:[],groups:[]},status={history:'loading',world:'loading'},updated={};
  return {data,status,updated,get owner(){return owner;},select(uid){if(owner===uid)return;owner=uid;version++;for(const k of Object.keys(data))data[k]=[];status.history=status.world=uid?'loading':'signed-out';for(const k of Object.keys(updated))delete updated[k];},ticket(){return {owner,version};},apply(part,result,ticket){if(ticket.owner!==owner||ticket.version!==version)return false;for(const k of part==='history'?['inbox','meetings','friends','requests','groups']:['world','nearby'])data[k]=Array.isArray(result[k])?result[k]:[];status[part]='ready';updated[part]=Date.now();return true;},fail(part,ticket){if(ticket.owner!==owner||ticket.version!==version)return false;status[part]='error';return true;}};
 };
})(globalThis);
