const mode=import.meta.env?.MODE
export const firebaseEmulatorMode=import.meta.env?.DEV===true && mode==='emulator'
export const firebaseAppCheckDebugMode=import.meta.env?.DEV===true && mode==='cloud-debug'
export const firebaseCloudMode=mode==='cloud'||firebaseAppCheckDebugMode
