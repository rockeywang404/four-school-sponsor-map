// Node-based storage tests load this module without Vite.
export const firebaseEmulatorMode=import.meta.env?.DEV===true && import.meta.env.MODE==='emulator'
