import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {emulatorProjectId} from '../src/services/emulatorProject.ts'

const test = process.argv[2] === 'test'
const cli = createRequire(import.meta.url).resolve('firebase-tools/lib/bin/firebase.js')
const args = [
  test ? 'emulators:exec' : 'emulators:start',
  '--only', 'auth,firestore',
  '--project', emulatorProjectId,
  '--non-interactive'
]
if (test) {
  args.push('node --experimental-strip-types --test tests/emulator/firebase.test.ts')
}

const result = spawnSync(process.execPath, [cli, ...args], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  stdio: 'inherit',
  env: {
    ...process.env,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ??
      fileURLToPath(new URL('../.firebase/cli/', import.meta.url)),
    FIREBASE_EMULATORS_PATH: process.env.FIREBASE_EMULATORS_PATH ??
      fileURLToPath(new URL('../.firebase/emulators/', import.meta.url))
  }
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
