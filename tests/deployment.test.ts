import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createServer,resolveConfig} from 'vite'

test('Local 與 Cloud 可在無 ORS 設定下啟動，且啟動模組不載入 ORS adapter',async()=>{
 const publicConfig={
  VITE_FIREBASE_API_KEY:'unit-test-only',
  VITE_FIREBASE_AUTH_DOMAIN:'fixture-mvp.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID:'fixture-mvp',
  VITE_FIREBASE_APP_ID:'unit-test-only'
 }
 const keys=[...Object.keys(publicConfig),'VITE_ROUTING_PROXY_URL']
 const previous=new Map(keys.map(key=>[key,process.env[key]]))
 try {
  Object.assign(process.env,publicConfig)
  delete process.env.VITE_ROUTING_PROXY_URL
  for(const mode of ['development','cloud']){
   const server=await createServer({
    mode,
    // This test transforms application modules without requesting optimized dependencies.
    optimizeDeps:{noDiscovery:true,include:[]},
    server:{middlewareMode:true,watch:null,ws:false}
   })
   try{
    const app=await server.transformRequest('/src/App.tsx')
    const map=await server.transformRequest('/src/components/MapView.tsx')
    for(const module of [app,map]){
     assert.ok(module)
     assert.doesNotMatch(module.code,/services\/routing|VITE_ROUTING_PROXY_URL|openrouteservice\.org/)
    }
   }finally{await server.close()}
  }
  process.env.VITE_ROUTING_PROXY_URL='https://routing-test.invalid'
  for(const mode of ['production','cloud']){
   const config=await resolveConfig({mode},'build')
   assert.equal(config.base,'./')
   assert.equal(config.build.outDir,mode==='cloud'?'dist-cloud':'dist')
   assert.equal(config.env.VITE_ROUTING_PROXY_URL,undefined)
   assert.equal(config.env.VITE_FIREBASE_PROJECT_ID,mode==='cloud'?'fixture-mvp':undefined)
  }
 }finally{
  for(const [key,value] of previous){
   if(value===undefined)delete process.env[key]
   else process.env[key]=value
  }
 }
})
