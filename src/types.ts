import { createWorker } from '@valtown/codemirror-ts/worker'
import type TS from 'typescript'

export type ValTownAPI = ReturnType<typeof createWorker>

export interface LSPAPI extends ValTownAPI {
  deleteFile(path: string): void
  setCompilerOptions(options: TS.CompilerOptions): void
}
