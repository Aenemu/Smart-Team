// Retry only reporting to the extension. The background checks both IDs
// and rejects duplicates that were committed before a lost acknowledgement.
const current=()=>n.getActiveMessageId()===a&&n.getActiveReplyAttemptId()===m
async function report(){
  for(let index=0;index<3&&current();index++){
    let timer
    try{
      const result=await Promise.race([
        e.sendRuntimeMessage(payload),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('群聊回傳逾時')),8000)})
      ])
      if(!current())return
      if(!result?.ok)throw Error(result?.error||'群聊未確認接收')
      n.clearActivePrompt(a)
      Z()
      return
    }catch(err){
      if(!current())return
      r.warn('reply:report-failed',{messageId:a,error:String(err)})
      if(index===2){
        n.clearActivePrompt(a)
        Z()
        e.reportRoleError(a,'已擷取回覆，但群聊未確認接收。請檢查原始視窗。',payload.chatId,payload.roleId,m)
        return
      }
      await new Promise(resolve=>setTimeout(resolve,500*(index+1)))
    }finally{clearTimeout(timer)}
  }
}
void report()
