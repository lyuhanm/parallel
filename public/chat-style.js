/* Local-only TXT analysis. No source sentences, sender names or contacts leave the browser. */
(function(root){
 function parse(text){
  const lines=String(text).slice(0,150000).split(/\r?\n/),rows=[],authors=new Set();let author=null;
  for(let line of lines){line=line.trim();if(!line||/^\[?(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}:\d{2})(?:[^a-zA-Z\u4e00-\u9fff]*)$/.test(line))continue;
   line=line.replace(/^\[?\d{4}[-/]\d{1,2}[-/]\d{1,2}[T ,]*\d{1,2}:\d{2}(?::\d{2})?\]?\s*[-,]?\s*/,'').replace(/^\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/,'');
   const m=line.match(/^([^:：\n]{1,32})[:：]\s*(.*)$/);
   if(m&&!/^(https?|\d+|消息|message)$/i.test(m[1])){author=m[1].trim();authors.add(author);if(m[2])rows.push({author,text:m[2]});}
   else if(/^.{1,32}\s+\d{4}[-/]\d/.test(line)){author=line.replace(/\s+\d{4}[-/].*/,'');authors.add(author);}
   else rows.push({author,text:line});
  }
  return {rows,authors:[...authors].slice(0,40)};
 }
 function analyze(parsed,author){
  const rows=parsed.rows.filter(r=>!parsed.authors.length||r.author===author).map(r=>r.text).filter(t=>!/^\[(?:图片|语音|视频|image|voice|video)\]$/i.test(t));
  const n=rows.length,lengths=rows.map(t=>t.length).sort((a,b)=>a-b),ratio=re=>rows.filter(t=>re.test(t)).length/Math.max(n,1),text=rows.join(' '),zh=(text.match(/[\u4e00-\u9fff]/g)||[]).length,en=(text.match(/[a-z]/gi)||[]).length;
  const vocabulary=['哈哈','嘿嘿','嗯','好呀','好哇','呀','诶','唉','笑死','hhh','lol','haha'];const markers=vocabulary.filter(w=>rows.filter(t=>t.toLowerCase().includes(w)).length>=Math.max(2,n*.08)).slice(0,6);
  return {version:1,confirmed:true,markers,messages:n,medianLength:lengths[Math.floor(n/2)]||0,shortRatio:lengths.filter(n=>n<=28).length/Math.max(n,1),questionRatio:ratio(/[?？]/),emojiRatio:ratio(/\p{Extended_Pictographic}/u),exclamationRatio:ratio(/[!！]/),ellipsisRatio:ratio(/…|\.{3}/),language:zh>en?'zh':en>zh*3?'en':'mixed'};
 }
 root.ParallelChatStyle={parse,analyze};if(typeof module!=='undefined')module.exports=root.ParallelChatStyle;
})(globalThis);
