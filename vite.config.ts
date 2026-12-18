import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({command,mode})=>{
 if(command==='build' && mode==='emulator')throw Error('Firebase Emulator mode requires the Vite dev server.')
 return {base:'./',plugins:[react()],envDir:mode==='emulator'?false:undefined}
})
