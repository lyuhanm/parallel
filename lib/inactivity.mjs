// Human visits only. Cloud ticks, AI messages and profile.updated are not online evidence.
export const INACTIVITY_MS=30*24*60*60*1000;
export function inactivityAt(u){const seen=new Date(u.last_seen_at).getTime();return Number.isFinite(seen)?seen+INACTIVITY_MS:Infinity;}
export function isDormant(u,now=Date.now()){return !!u.dormancy?.since||now>=inactivityAt(u);}
