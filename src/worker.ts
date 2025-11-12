import {
  createSystem,
  createVirtualTypeScriptEnvironment,
  VirtualTypeScriptEnvironment,
} from '@typescript/vfs'
import { createWorker as createWorkerValTown } from '@valtown/codemirror-ts/worker'
import * as Comlink from 'comlink'
import type TS from 'typescript'
import { createDebug } from './utils'

const debug = createDebug('solid-codemirror-ts/worker', true)

export interface TSLSP extends ReturnType<typeof createWorkerValTown> {
  deleteFile(path: string): void
  setTypes(types: Record<string, string>): void
}

Comlink.expose(
  ((): TSLSP => {
    let env: VirtualTypeScriptEnvironment | undefined
    const fsMap = new Map<string, string>()
    const system = createSystem(fsMap)
    const compilerOpts: TS.CompilerOptions = {
      // paths: {
      //   prelude: ['/node_modules/prelude/lib.js'],
      //   'prelude/solid-js': ['/node_modules/prelude/solid-js/types/index.js'],
      //   'prelude/solid-js/store': ['/node_modules/prelude/solid-js/store/types/index.js'],
      //   'prelude/pixi.js': ['/node_modules/prelude/pixi.js/lib/index.js'],
      // },
    }

    const result = createWorkerValTown(
      (async () => {
        // @ts-ignore
        const ts = await import(
          // @ts-ignore
          'https://esm.sh/typescript@5.7.2'
        )

        env = createVirtualTypeScriptEnvironment(system, [], ts, compilerOpts)

        return { env }
      })(),
    )

    return {
      initialize() {
        debug('initialize')
        return result.initialize()
      },
      updateFile(params): void {
        debug('updateFile', params)
        return result.updateFile(params)
      },
      getLints(params) {
        debug('getLints', params)
        return result.getLints(params)
      },
      getAutocompletion(params) {
        debug('getAutocompletion', params)
        return result.getAutocompletion(params)
      },
      getHover(params) {
        debug('getHover', params)
        return result.getHover(params)
      },
      getEnv() {
        debug('getEnv')
        return result.getEnv()
      },
      deleteFile(path) {
        debug('deleteFile')
        return env?.deleteFile(path)
      },
      setTypes(types: Record<string, string>, clear?: boolean) {
        if (clear) {
          fsMap.clear()
        }
        for (const path in types) {
          fsMap.set(path, types[path]!)
        }
      },
      setPackages(pacakges: Array<string>, clear?: boolean) {
        if (clear) {
        }
      },
    }
  })(),
)
