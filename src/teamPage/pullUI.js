let otChecking=false
const otStates={binding:'等待網頁連線',prompt:'核對本輪訊息',answer:'等候網頁回覆',writing:'正在生成',images:'正在讀取圖片',stable:'正在確認回覆',changed:'核對回覆狀態',frame:'網頁連線中斷',read:'網頁讀取失敗',done:'正在同步',failed:'背景同步失敗'}
Object.assign(otStates,{baseline:'缺少傳送紀錄',different:'網頁顯示其他提問',confirm:'確認是否已送出',missing:'尚未找到回答區域',count:'核對新增回答數量',unchanged:'等候回答內容更新'})
async function otCheck(){
  if(otChecking||!Jn.isPrimary()||(!Object.values(ae.chatsById).some(chat=>chat.otWave)&&!document.querySelector('[data-ot-wait]')&&!Object.values(ae.rolesById).some(r=>r.modelSource!=='external'&&r.lastPromptMessageId&&r.status!=='stopped')))return
  otChecking=true
  let stages={}
  try{
    const previous=ae
    const result=await jt('OT_COLLECT')
    if(!result?.ok)throw Error()
    stages=result.stages
    if(previous===ae&&JSON.stringify(result.store)!==JSON.stringify(ae))xt(result.store)
  }catch{stages=null}finally{otChecking=false}
  for(const el of document.querySelectorAll('[data-ot-wait]')){
    const label=otStates[stages?stages[el.dataset.otWait]:'failed']
    if(label)el.textContent=label+' '
  }
}
setInterval(otCheck,2300)

;
