// Keep a task's request/delivery lifecycle separate from its author.
module.exports=({ui,bg,sub})=>{
 const B=(x,y)=>bg=sub(bg,x,y), U=(x,y)=>ui=sub(ui,x,y)
 B('case"chat.list":return{chats:', 'case"chat.list":return{mioSender:1,chats:')
 B('raw:FE(t,o,s,a),reference:n.reference','raw:FE(t,o,s,a),publisherId:n.publisherId??t.chatsById[o]?.publisherId,reference:n.reference')
 B('let F=U.targetRoleIds;',`let F=U.targetRoleIds;
 let otAuthor;
 if(h.publisherId!==undefined&&h.publisherId!==''){
   otAuthor=A.find(role=>role.id===h.publisherId&&role.chatId===E.id)
   if(!otAuthor)throw Error('任務發布者不在本群，請重新指定')
   F=F.filter(id=>id!==otAuthor.id)
   if(!F.length)throw Error('請選擇發布者以外的成員')
 }`)
 B('seq:E.nextMessageSeq,type:"user",content:U.content','seq:E.nextMessageSeq,type:"user",...(otAuthor?{senderRoleId:otAuthor.id,senderName:otAuthor.name}:{}),content:U.content')
 B('r==="en"?`User latest message:', 'e.userMessage.senderRoleId?e.userMessage.senderName+" 發布的任務：\\n"+e.userMessage.content:r==="en"?`User latest message:')
 B('e.type==="user"?r==="en"?"User":"使用者"', 'e.type==="user"?e.senderName??(r==="en"?"User":"使用者")')
 B('function wk(e,t){return e.type','function wk(e,t){return e.senderName??(e.type')
 B('t==="en"?"User":"使用者"}function pc','t==="en"?"User":"使用者")}function pc')
 B('i=s.length>0?s:BE(e,n,o,a)','i=o.senderRoleId||s.length>0?s:BE(e,n,o,a)')
 B('messageId:o.id,status:o.status,targetRoleIds:a','messageId:o.id,waveActive:n.otWave?.messageId===o.id,status:o.status,targetRoleIds:a')
 U('t.type==="user"?"我"','t.type==="user"?t.senderName??"我"')
 U('e.type==="user"?"我"','e.type==="user"?e.senderName??"我"')
 U('for(const a of e){(!o||a.createdAt-o>=Dr)',`for(const original of e){
 const a=original.senderRoleId?{...original,type:'assistant',roleId:original.senderRoleId,roleName:original.senderName,status:'received'}:original
 ;(!o||a.createdAt-o>=Dr)`)
 U('m.type==="assistant"){const ue=document.createElement("div");ue.className="message-tools"', 'm.type==="assistant"&&!m.senderRoleId){const ue=document.createElement("div");ue.className="message-tools"')
 return {ui,bg}
}
