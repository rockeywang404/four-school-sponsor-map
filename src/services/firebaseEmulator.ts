import {initializeApp} from 'firebase/app'
import {connectAuthEmulator,inMemoryPersistence,initializeAuth} from 'firebase/auth'
import {connectFirestoreEmulator,getFirestore} from 'firebase/firestore'
import firebaseConfig from '../../firebase.json' with {type:'json'}

import {emulatorProjectId} from './emulatorProject.ts'

export function createEmulatorClients(name:string){
 const app=initializeApp({projectId:emulatorProjectId,apiKey:'demo-emulator-key'},name)
 const {auth:authAddress,firestore}=firebaseConfig.emulators
 const auth=initializeAuth(app,{persistence:inMemoryPersistence})
 connectAuthEmulator(auth,`http://${authAddress.host}:${authAddress.port}`,{disableWarnings:true})
 const db=getFirestore(app)
 connectFirestoreEmulator(db,firestore.host,firestore.port)
 return {app,auth,db}
}
