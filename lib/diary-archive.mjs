import {dayFootprintSnapshot,presentFootprints} from './footprints.mjs';
import {database,user} from './db.mjs';
import Life from './life-core.cjs';
import {presentDiaries} from './narrative.mjs';
import {presentStoryArt} from './story-art.mjs';

export function validDay(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const time=Date.parse(value+'T12:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
function invalid(){throw Object.assign(new Error('日期无效。'),{status:400});}
export async function diaryMonth(uid,month,now=Date.now()){
  if(typeof month!=='string'||!/^\d{4}-\d{2}$/.test(month)||!validDay(month+'-01'))invalid();
  const [y,m]=month.split('-').map(Number),next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  const today=Life.clock(now).date;
  // Read only a month's tiny index, never image bytes or the full diary history in a status poll.
  const rows=(await database().query("SELECT id, replace(record->>'date','.','-') AS day FROM parallel_stories WHERE uid=$1 AND record->>'type'='diary' AND replace(record->>'date','.','-') >= $2 AND replace(record->>'date','.','-') < $3 AND replace(record->>'date','.','-') < $4 ORDER BY day",[uid,month+'-01',next+'-01',today])).rows;
  return {month,days:rows.filter(r=>validDay(r.day)).map(r=>({day:r.day,id:r.id}))};
}
export async function diaryDay(uid,day,now=Date.now()){
  if(!validDay(day))invalid();
  if(day>=Life.clock(now).date)return {diary:null};
  const row=(await database().query("SELECT record - 'coverImage' AS record, (record ? 'coverImage') AS has_cover FROM parallel_stories WHERE uid=$1 AND record->>'type'='diary' AND replace(record->>'date','.','-')=$2 ORDER BY created DESC LIMIT 1",[uid,day])).rows[0];
  const diary=row?{...row.record,...(row.has_cover?{coverImage:'/api/story/image/'+encodeURIComponent(row.record.id)}:{})}:null;
  if(diary){
    let snapshot=diary.footprints;
    if(!snapshot||snapshot.version!==2){snapshot=await dayFootprintSnapshot(uid,day,now,{fallbackEvents:diary.events||[]});await database().query("UPDATE parallel_stories SET record=jsonb_set(record,'{footprints}',$3::jsonb) WHERE uid=$1 AND id=$2 AND NOT (record ? 'footprints')",[uid,diary.id,JSON.stringify(snapshot)]);}
    diary.footprints=await presentFootprints(uid,snapshot);
  }
  return {diary:diary?(await presentDiaries(uid,[presentStoryArt(diary,await user(uid))],database()))[0]:null};
}
