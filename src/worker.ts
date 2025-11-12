import { createSystem, createVirtualTypeScriptEnvironment } from '@typescript/vfs'
import { createWorker } from '@valtown/codemirror-ts/worker'
import * as Comlink from 'comlink'
import { createMemo, createRoot, createSignal, on } from 'solid-js'
import type TS from 'typescript'
import { LSPAPI } from './types'
import { createDebug } from './utils'

const debug = createDebug('solid-codemirror-ts/worker', true)

Comlink.expose(
  createRoot((): LSPAPI => {
    const fs = new Map<string, string>()
    const system = createSystem(fs)

    const [compilerOptions, setCompilerOptions] = createSignal<TS.CompilerOptions>({})

    const api = createMemo(
      on(compilerOptions, compilerOptions =>
        createWorker(
          (
            import(
              // @ts-ignore
              'https://esm.sh/typescript'
            ) as Promise<typeof TS>
          ).then(ts => ({
            env: createVirtualTypeScriptEnvironment(system, [], ts, compilerOptions),
          })),
        ),
      ),
    )

    return {
      initialize() {
        debug('initialize')
        return api().initialize()
      },
      updateFile(params): void {
        debug('updateFile', params)
        return api().getEnv().createFile(params.path, params.code)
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
      setCompilerOptions(options: TS.CompilerOptions) {
        setCompilerOptions(options)
      },
    }
  }),
)
