import type { Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import { CodeMirror } from 'src'

const App: Component = () => {
  const [files, setFiles] = createStore<Record<string, string>>({
    'index.ts': `import {sum} from "./math"
sum(1, 2);
sum(1);
sum('a', 'b')`,
    'math.ts': 'export const sum = (a: number, b: number) => a + b;',
  })
  return (
    <div>
      <h1>index.ts</h1>
      <CodeMirror
        files={files}
        path="index.ts"
        onInput={({ path, source }) => setFiles(path, source)}
      />
      <h1>math.ts</h1>
      <CodeMirror
        files={files}
        path="math.ts"
        onInput={({ path, source }) => setFiles(path, source)}
      />
    </div>
  )
}

export default App
