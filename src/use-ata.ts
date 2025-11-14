import { when, whenEffect } from '@bigmistqke/solid-whenever'
import { setupTypeAcquisition } from '@typescript/ata'
import { batch, createEffect, createResource, mapArray } from 'solid-js'
import { SetStoreFunction } from 'solid-js/store'
import type TS from 'typescript'
import { createDebug } from './utils'

const debug = createDebug('useATA', false)

export function useATA(config: {
  ts: Promise<typeof TS> | typeof TS
  name?: string
  files: Record<string, string>
  setFiles: SetStoreFunction<Record<string, string>>
}) {
  const [ata] = createResource(async () => {
    const typescript = await config.ts
    return setupTypeAcquisition({
      projectName: config.name ?? 'Default ATA Project',
      typescript,
      delegate: {
        receivedFile: (code: string, path: string) => {
          debug('receivedFile', { source: code, path })
        },
        started: () => {
          debug('ATA start')
        },
        progress: (downloaded: number, total: number) => {
          debug(`Got ${downloaded} out of ${total}`)
        },
        finished: vfs => {
          debug('ATA done', vfs)
          batch(() => {
            for (const [path, code] of vfs) {
              const normalizedPath = path.replace(/^./, '')
              config.setFiles(normalizedPath, code)
            }
          })
        },
      },
    })
  })

  createEffect(
    when(ata, ata => {
      createEffect(
        mapArray(
          () => Object.keys(config.files),
          path => whenEffect(() => config.files[path], ata),
        ),
      )
    }),
  )
}
