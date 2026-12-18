import {initializeApp} from 'firebase/app'
import {getAuth} from 'firebase/auth'
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check'
import {getFirestore} from 'firebase/firestore'
import {createFirebaseStore} from './firebaseStore'
import {createEmulatorClients} from './firebaseEmulator'
import {firebaseAppCheckDebugMode,firebaseCloudMode,firebaseEmulatorMode} from './storageMode'
import {createLocalStore,type Store} from './localStore'

export {localPersistence} from './browserStorage'
export type {Store} from './localStore'

const config={
 apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
 authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
 projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
 appId:import.meta.env.VITE_FIREBASE_APP_ID
}
export const cloudConfigured=firebaseCloudMode
const localStore=createLocalStore()
let firebaseStore:Store|undefined

export function getStore():Store{
 if(!firebaseEmulatorMode&&!cloudConfigured)return localStore
 if(firebaseStore)return firebaseStore
 if(firebaseEmulatorMode){
  const {auth,db}=createEmulatorClients('browser-emulator')
  return firebaseStore=createFirebaseStore(auth,db)
 }

 if(firebaseAppCheckDebugMode){
  if(location.hostname!=='127.0.0.1')throw Error('App Check debug is restricted to 127.0.0.1.')
  const debugGlobal=globalThis as typeof globalThis & {FIREBASE_APPCHECK_DEBUG_TOKEN?:boolean}
  debugGlobal.FIREBASE_APPCHECK_DEBUG_TOKEN=true
 }
 const app=initializeApp(config)
 const siteKey=import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY
 if(siteKey)initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true})
 return firebaseStore=createFirebaseStore(getAuth(app),getFirestore(app))
}
