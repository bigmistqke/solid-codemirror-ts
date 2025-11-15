import type { Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import { CodeMirror, LSPProvider, useATA } from 'src'
import { oneDark } from '@codemirror/theme-one-dark'
import TS from 'typescript'

const App: Component = () => {
  const [files, setFiles] = createStore<Record<string, string>>({
    'index.ts': `import {sum, multiply} from "./math";
import {createSignal} from "solid-js"

const [signal, setSignal] = createSignal(10)
setSignal('yolo');

const result = sum(5, 3);
const product = multiply(4, 7);
`,
    'math.ts': `/**
 * Simple test function
 * @example
 * \`\`\`javascript
 * const x = 5;
 * \`\`\`
 */
export const test = (x: number) => x;`,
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
        <CodeMirror path="index.ts" theme={oneDark} onInput={({ path, source }) => setFiles(path, source)} />
        <h1>math.ts</h1>
        <CodeMirror path="math.ts" theme={oneDark} onInput={({ path, source }) => setFiles(path, source)} />
      </LSPProvider>
    </div>
  )
}

export default App
