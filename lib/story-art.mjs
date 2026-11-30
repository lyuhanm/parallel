import {createHash} from 'node:crypto';

export const STORY_ART_VERSION=3;
export const STORY_ART_MODEL='gpt-image-2.5-sunburst-2026-09-08';
// Match both the generated character and the clothing used in a scene. No photo bytes
// are needed in status responses, and an old cover cannot survive an identity change.
export function storyArtIdentity(owner,version=STORY_ART_VERSION){
 if(!owner?.avatar?.avatarId)return null;
 const w=owner.profile?.wardrobe||owner.avatar.wardrobe||{};
 return createHash('sha256').update(JSON.stringify([version,owner.avatar.avatarId,...['top','color','bottom','bottomColor','shoeStyle','shoes'].map(k=>w[k]||'')])).digest('hex').slice(0,32);
}
export function matchesStoryArt(record,owner){
 if(![2,STORY_ART_VERSION].includes(record?.coverVersion))return false;
 const key=storyArtIdentity(owner,record.coverVersion);
 return !!key&&record.coverIdentity===key;
}
// Earlier server-generated diary illustrations are archival. The old static
// activity fallbacks were never stored with this provider provenance.
export function storyArtAccessKey(record,owner){
 if(matchesStoryArt(record,owner))return record.coverIdentity;
 if(record?.type==='diary'&&owner?.avatar?.avatarId&&record.coverVersion==null&&record.coverIdentity==null&&record.coverSource==='openai-episode-illustration'&&record.coverModel===STORY_ART_MODEL){
  return createHash('sha256').update(JSON.stringify(['legacy-diary',owner.uid,record.id,record.coverModel])).digest('hex').slice(0,32);
 }
 return null;
}
export function presentStoryArt(record,owner){
 const result={...record};delete result.coverFallbackImage;
 const key=record.coverImage&&storyArtAccessKey(record,owner);
 if(key){
  result.coverImage='/api/story/image/'+encodeURIComponent(record.id)+'?v='+key;
  result.coverKind='scene';return result;
 }
 delete result.coverImage;
 if(record.type==='diary'){result.coverKind='neutral';return result;}
 const version=owner?.avatar?.avatarId?[owner.avatar.avatarId,owner.profile?.wardrobe?.top||'',owner.profile?.wardrobe?.color||''].join('-'):null;
 if(version)result.coverFallbackImage='/api/community/portrait/'+encodeURIComponent(owner.uid)+'/'+encodeURIComponent(version);
 result.coverKind=version?'portrait':'neutral';return result;
}
