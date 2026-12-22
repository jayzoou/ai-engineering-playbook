// Run from this directory against a dedicated, seeded database.
// Bind both servers only to 127.0.0.1. Never attach tests to an existing web service.
import {spawn, spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from 'node:net'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
if(process.env.PGDATABASE!=='orders_lab') throw Error('Set PGDATABASE=orders_lab')
const api='4871', web='4287'
const env={...process.env,API_PORT:api,WEB_PORT:web}
function run(command,...args){
  const r=spawnSync(command,args,{env,stdio:'inherit'})
  if(r.error) throw r.error
  assert.equal(r.status,0,command+' '+args.join(' '))
}
async function start(port,path,status,command,...args){
  const probe=createServer()
  probe.listen(Number(port),'127.0.0.1')
  await once(probe,'listening')
  await new Promise(r=>probe.close(r))
  const child=spawn(command,args,{env,stdio:'inherit'})
  await once(child,'spawn')
  for(let i=0;i<100;i++){
    if(child.exitCode!==null) break
    try {
      const r=await fetch('http://127.0.0.1:'+port+path,{signal:AbortSignal.timeout(500)})
      if(r.status===status) return child
    } catch {}
    await delay(100)
  }
  child.kill()
  throw Error(command+' did not become ready')
}
async function stop(child){
  if(child && child.exitCode===null && child.signalCode===null){
    child.kill()
    await once(child,'exit')
  }
}
const types=readFileSync('frontend/api.d.ts','utf8')
run('npm','run','types')
assert.equal(readFileSync('frontend/api.d.ts','utf8'),types,'Review changes to generated types')
run('npm','run','build')
run('node','../../cases/request-race-condition/order-filter.test.mjs')
run('.venv/bin/python','backend-python/report.py')
for(const [cmd,...args] of [
  ['node','--import','tsx','backend-node/server.ts'],
  ['.venv/bin/python','-m','uvicorn','server:app','--app-dir','backend-python','--port',api,'--log-level','warning']
]){
  let server,front
  console.log('Starting '+cmd)
  try{
    server=await start(api,'/api/session',401,cmd,...args)
    front=await start(web,'/',200,'node_modules/.bin/vite','frontend','--port',web,'--host','127.0.0.1','--strictPort')
    run('npm','test')
    run('npm','run','browser')
  }finally{await stop(front);await stop(server)}
}
