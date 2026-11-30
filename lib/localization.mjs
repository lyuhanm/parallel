import {database,transaction} from './db.mjs';
import {ask} from './engine.mjs';
import {createTranslator,chunks,protectNames} from './translation.mjs';
import {messageForTranslation} from './community.mjs';
import {requireConsent} from './safety.mjs';
const translate=createTranslator({database,transaction,ask,authorize:requireConsent});
export async function translatePresentation(uid,texts,target,options){return translate(uid,texts,target,options);}
export async function translateMessage(uid,conversation,id,target){
 // Authorize each read, even a cache hit. No message or friendship is created.
 const message=conversation.startsWith('group-')?await (await import('./groups.mjs')).groupMessageForTranslation(uid,conversation,id):await messageForTranslation(uid,conversation,id);
 // Both participants choose whether their words may be sent to an AI translator.
 const beforeNew=async()=>{if(message.sender&&message.sender!==uid)await requireConsent(message.sender);};
 if(!['en','zh'].includes(target))throw Object.assign(new Error('Invalid translation language.'),{status:400});
 const protectedText=protectNames(message.text,message.names);let text='';for(const part of chunks(protectedText.text)){const result=(await translatePresentation(uid,[part],target,{beforeNew}))[part];if(result.status!=='ready')return {status:result.status};text+=(target==='en'&&text?' ':'')+result.text;}
 return {id:message.id,text:protectedText.restore(text),status:'ready',language:target};
}
