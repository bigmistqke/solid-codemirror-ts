import {
  createDefaultMapFromCDN,
  createSystem,
  createVirtualTypeScriptEnvironment,
} from '@typescript/vfs'
import { createWorker } from '@valtown/codemirror-ts/worker'
import * as Comlink from 'comlink'
import { createMemo, createRoot, createSignal, on } from 'solid-js'
import TS from 'typescript'
import { LSPAPI } from './types'
import { createDebug } from './utils'

const debug = createDebug('solid-codemirror-ts/worker', true)

Comlink.expose(
  createRoot((): LSPAPI => {
    const [compilerOptions, setCompilerOptions] = createSignal<TS.CompilerOptions>({})

    function createEnvFactory() {
      const promise = new Promise<{ system: TS.System; ts: typeof TS; fs: Map<string, string> }>(
        async resolve => {
          const ts = await Promise.resolve(TS)
          const fs = await createDefaultMapFromCDN(
            {
              target: ts.ScriptTarget.ES2015,
            },
            ts.version,
            false,
            ts,
          )
          const system = createSystem(fs)
          resolve({ system, ts, fs })
        },
      )

      return async function (compilerOptions: TS.CompilerOptions) {
        const { system, ts, fs } = await promise
        return {
          env: createVirtualTypeScriptEnvironment(system, [], ts, compilerOptions),
        }
      }
    }

    const createEnv = createEnvFactory()

    const api = createMemo(
      on(compilerOptions, compilerOptions => createWorker(createEnv(compilerOptions))),
    )

    const workerAPI: LSPAPI = {
      initialize() {
        debug('initialize')
        return api().initialize()
      },
      updateFile(params): void {
        debug('updateFile', params)
        return api().updateFile(params)
      },
      getLints(params) {
        debug('getLints', params)
        return api().getLints(params)
      },
      getAutocompletion(params) {
        debug('getAutocompletion', params)
        return api().getAutocompletion(params)
      },
      getHover(params) {
        debug('getHover', params)
        return api().getHover(params)
      },
      getEnv() {
        debug('getEnv')
        return api().getEnv()
      },
      deleteFile(path) {
        debug('deleteFile')
        return api().getEnv().deleteFile(path)
      },
      async setCompilerOptions(options: TS.CompilerOptions) {
        setCompilerOptions(current => ({
          ...current,
          ...options,
        }))
        await api().initialize()
      },
    }

    return workerAPI
  }),
)
