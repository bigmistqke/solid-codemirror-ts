import type { Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import { CodeMirror, LSPProvider, useATA } from 'src'
import TS from 'typescript'

const App: Component = () => {
  const [files, setFiles] = createStore<Record<string, string>>({
    'index.ts': `import {sum} from "./math";
import {createSignal} from "solid-js"

const [signal, setSignal] = createSignal(10)
setSignal('yolo');
`,
    'math.ts': 'export const sum = (a: number, b: number) => a + b;',
  })

  useATA({
    ts: TS,
    files,
    setFiles,
  })

  return (
    <div>
      <LSPProvider
        files={files}
        tsconfig={{
          target: TS.ScriptTarget.ES5,
          moduleResolution: TS.ModuleResolutionKind.Bundler,
          allowImportingTsExtensions: true,
          lib: ['es5', 'esnext', 'dom'],
          module: TS.ModuleKind.ESNext,
          allowJs: true,
          checkJs: true,
          noEmit: true,
          composite: true,
          strict: true,
          baseUrl: '.',
        }}
      >
        <h1>index.ts</h1>
        <CodeMirror path="index.ts" onInput={({ path, source }) => setFiles(path, source)} />
        <h1>math.ts</h1>
        <CodeMirror path="math.ts" onInput={({ path, source }) => setFiles(path, source)} />
      </LSPProvider>
    </div>
  )
}

export default App
