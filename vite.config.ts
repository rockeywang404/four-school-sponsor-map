import {defineConfig,loadEnv} from 'vite'
import react from '@vitejs/plugin-react'
import {resolve} from 'node:path'

const publicMapSettings=['VITE_TILE_URL','VITE_TILE_ATTRIBUTION','VITE_ROUTING_PROXY_URL']
const firebaseSettings=['VITE_FIREBASE_API_KEY','VITE_FIREBASE_AUTH_DOMAIN','VITE_FIREBASE_PROJECT_ID','VITE_FIREBASE_APP_ID']
const appCheckSiteKey='VITE_FIREBASE_APP_CHECK_SITE_KEY'

export default defineConfig(({command,mode})=>{
 const emulator=mode==='emulator'
 const debug=mode==='cloud-debug'
 const cloud=mode==='cloud'||debug
 if(command==='build'&&(emulator||debug))throw Error('Emulator and App Check debug modes are dev-server only.')

 const envDir=debug?resolve('.firebase/app-check-debug'):process.cwd()
 if(cloud){
  const settings=loadEnv(mode,envDir,'VITE_FIREBASE_')
  const missing=[...firebaseSettings,...(debug?[appCheckSiteKey]:[])].filter(key=>!settings[key]?.trim())
  if(missing.length)throw Error('Missing Firebase Web App settings: '+missing.join(', '))
  const projectId=settings.VITE_FIREBASE_PROJECT_ID
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)||projectId.startsWith('demo-')){
   throw Error('Cloud mode requires a valid non-demo Firebase project ID.')
  }
  if(settings.VITE_FIREBASE_AUTH_DOMAIN!==projectId+'.firebaseapp.com'){
   throw Error('Use the default Firebase authDomain for the selected project ID.')
  }
  if(debug){
   const production=loadEnv('cloud',process.cwd(),'VITE_FIREBASE_')
   if(!production.VITE_FIREBASE_PROJECT_ID||production.VITE_FIREBASE_PROJECT_ID===projectId){
    throw Error('App Check debug requires a separately configured non-production Firebase project.')
   }
  }
 }

 return {
  base:'./',
  plugins:[react()],
  envDir:emulator?false:envDir,
  envPrefix:cloud?[...publicMapSettings,...firebaseSettings,appCheckSiteKey]:publicMapSettings,
  build:{outDir:cloud?'dist-cloud':'dist'}
 }
})
