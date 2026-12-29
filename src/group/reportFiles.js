// Documents are deliberately outside the group store, history exports and prompt snapshots.
function stFileRecord(meta) {
  return [meta.chatId,meta.sourceMessageId,meta.id,meta.roleId,meta.stFile.id]
}
async function stFileIO(meta,text){
  if(meta.stFile?.cleared)return undefined
  const key=stFileRecord(meta)
  if(key.some(k=>typeof k!=='string'||!k))throw Error('無效的任務文件識別碼')
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('smart-team-private-reports',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('txt')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('txt',text===undefined?'readonly':'readwrite')
      const files=tx.objectStore('txt')
      const request=text===undefined?files.get(key):files.add(text,key)
      tx.oncomplete=()=>{db.close();resolve(request.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
function stFileName(m){
  const author=String(m.roleName||'成員').replace(/[^\p{L}\p{N}_-]/gu,'_').slice(0,36)
  return '任務回報-'+author+'-'+m.stFile.id.slice(0,8)+(m.stFile.format==='md'?'.md':'.txt')
}
async function stDownloadReport(m){
  const text=await stFileIO(m)
  if(typeof text!=='string')throw Error('此瀏覽器找不到這份本機文件，請檢查 EXE 的 Reports 資料夾。')
  const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:m.stFile.format==='md'?'text/markdown;charset=utf-8':'text/plain;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download=stFileName(m)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
