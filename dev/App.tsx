import type { Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import { CodeMirror, LSPProvider, useATA } from 'src'
import TS from 'typescript'

const App: Component = () => {
  const [files, setFiles] = createStore<Record<string, string>>({
    'index.ts': `import {sum} from "./math";
import {createSignal} from "solid-js";

sum(0, 1);
sum(0);
sum("0", "1")

const [signal, setSignal] = createSignal<number>(0);
setSignal(10);
setSignal("10");`,
    'math.ts': 'export const sum = (a: number, b: number) => a + b;',
  })

  useATA({
    // @ts-ignore
    ts: import('https://esm.sh/typescript') as Promise<typeof TS>,
    files,
    setFiles,
  })

  return (
    <div>
      <LSPProvider
        files={files}
        tsconfig={{
          target: TS.ScriptTarget.ESNext,
          moduleResolution: TS.ModuleResolutionKind.Bundler,
          allowImportingTsExtensions: true,
          lib: ['esnext', 'dom'],
          module: TS.ModuleKind.ESNext,
          allowJs: true,
          checkJs: true,
          noEmit: true,
          composite: true,
          strict: true,
          baseUrl: '.',
          paths: {
            solid: ['node_modules/solid-js/types/index.d.ts'],
          },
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
