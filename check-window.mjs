import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
for(const target of ['Chrome','Firefox']){
 const read=f=>fs.readFileSync('dist/'+target+'/'+f,'utf8')
 const js=read('team.js'),css=read('team.css')
 assert.doesNotMatch(read('team.html')+js+css,/close-window|closeWindowEl|window-dot-close/)
 assert.match(css,/\.app-shell \{[^}]*left: 50%;[^}]*top: 50%;[^}]*translate\(-50%, -50%\)/)
 const events=()=>({style:{},addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v}})
 const shell=events(),win=events(),launch=events(),min=events(),full=events(),state=new Set()
 shell.classList={contains:k=>state.has(k),toggle:(k,on)=>on?state.add(k):state.delete(k)}
 shell.getBoundingClientRect=()=>{throw Error('unexpected layout read')}
 const factory=vm.runInNewContext(js.slice(js.indexOf('function createFloatingWindowControls'),js.indexOf('\n}',js.indexOf('function createFloatingWindowControls'))+2)+';createFloatingWindowControls',{window:win})
 const ctrl=factory({appShellEl:shell,windowLauncherEl:launch,toggleWindowSizeEl:min,toggleFullscreenEl:full})
 ctrl.registerFloatingWindowControls()
 assert.match(read('team.html').split('id="window-launcher"')[1].split('</button>')[0],/M19 19 5 5M5 16V5h11/)
 for(const selector of ['summary','.st-more','.st-grip','button']){
   for(const clientY of [16,36,52]){
     shell.pointerdown({button:0,clientY,target:{closest:s=>s.split(', ').includes(selector)},preventDefault(){throw Error('click intercepted')}})
   }
 }
 console.log('PASS',target,'normal window menu, member controls and northwest launcher')

 for(const mode of ['default','dragged','fullscreen','role']){
   if(mode==='dragged')Object.assign(shell.style,{left:'8px',top:'19px',transform:'none',width:'800px',height:'560px'})
   if(mode==='fullscreen')full.click()
   if(mode==='role')ctrl.setWindowMinimized(true)
   else min.click()
   assert(state.has('minimized')&&!launch.hidden)
   win.resize()
   launch.click()
   assert(launch.hidden&&!state.has('minimized')&&!state.has('fullscreen'))
   for(const k of ['left','top','transform'])assert.equal(shell.style[k],'')
   if(mode!=='default'){assert.equal(shell.style.width,'800px');assert.equal(shell.style.height,'560px')}
 }
 shell.getBoundingClientRect=()=>({left:20,top:10,width:800,height:560})
 shell.classList.add=k=>state.add(k)
 shell.setPointerCapture=()=>{}
 shell.pointerdown({target:{closest:()=>false},button:0,clientX:140,clientY:42,pointerId:1,preventDefault(){}})
 assert(state.has('dragging'))
 console.log('PASS',target,'restore centering, dragged size, fullscreen, role view and resize while hidden')
}
