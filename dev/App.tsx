import { oneDark } from '@codemirror/theme-one-dark'
import type { Component } from 'solid-js'
import { createStore } from 'solid-js/store'
import { CodeMirror, LSPProvider, useATA } from 'src'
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
 * Adds two numbers together
 * @param a - The first number
 * @param b - The second number  
 * @returns The sum of a and b
 * @example
 * \`\`\`typescript
 * const result = sum(2, 3);
 * console.log(result); // 5
 * \`\`\`
 */
export const sum = (a: number, b: number) => a + b;

/**
 * # Advanced Mathematical Operations
 * 
 * This function demonstrates **comprehensive markdown support** in JSDoc comments.
 * 
 * ## Text Formatting Examples
 * 
 * - **Bold text** for emphasis
 * - *Italic text* for subtle emphasis
 * - ***Bold and italic*** combined
 * - ~~Strikethrough~~ for deprecated features
 * - \`inline code\` for code references
 * 
 * ## Links and References
 * 
 * - [MDN Math Documentation](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math)
 * - [TypeScript Handbook](https://www.typescriptlang.org/docs/ "Official TypeScript Docs")
 * - See also: {@link https://mathjs.org/}
 * 
 * ## Lists Examples
 * 
 * ### Unordered List of Features:
 * * Fast computation
 * * Type-safe operations
 *   * With nested items
 *   * Supporting **formatted** text
 * * Zero dependencies
 * 
 * ### Ordered Algorithm Steps:
 * 1. Validate input parameters
 * 2. Perform multiplication
 * 3. Return the result
 *    1. With proper type checking
 *    2. Including error handling
 * 
 * 
 * ## Blockquotes
 * 
 * > "Mathematics is the language of the universe."
 * > 
 * > This function implements basic arithmetic operations
 * > with full TypeScript support.
 * 
 * ## Code Examples
 * 
 * ### Basic Usage:
 * \`\`\`javascript
 * // Simple multiplication
 * const result = multiply(3, 4);
 * console.log(result); // 12
 * \`\`\`
 * 
 * ### Advanced Usage with Types:
 * \`\`\`typescript
 * // Using with TypeScript types
 * type Calculator = {
 *   multiply: (x: number, y: number) => number;
 * };
 * 
 * const calc: Calculator = {
 *   multiply: (x, y) => x * y
 * };
 * \`\`\`
 * 
 * ## Performance Table
 * 
 * | Operation | Time (ms) | Memory (KB) |
 * |-----------|-----------|-------------|
 * | multiply  | 0.001     | 8           |
 * | divide    | 0.002     | 12          |
 * | power     | 0.003     | 16          |
 * 
 * ---
 * 
 * ## Mixed Content Example
 * 
 * This function performs **multiplication** of two \`number\` values.
 * It's *extremely fast* and supports both positive and negative numbers.
 * The result is always a \`number\` type, even for large values like \`999999 * 999999\`.
 * 
 * @param x - First number to multiply (\`x\` can be any valid number)
 * @param y - Second number to multiply (\`y\` can be any valid number)
 * @returns The **product** of \`x * y\` as a *number*
 * 
 * @example
 * Basic multiplication with inline \`code\`:
 * \`\`\`js
 * multiply(3, 4); // returns 12
 * multiply(-5, 3); // returns -15
 * \`\`\`
 * 
 * @example  
 * With **variables** and *type annotations*:
 * \`\`\`typescript
 * const a: number = 5;
 * const b: number = 6;
 * const result = multiply(a, b); // result is 30
 * \`\`\`
 * 
 * @see [Math.imul()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/imul) - For 32-bit multiplication
 * @see {@link sum} - Related addition function
 * 
 * @todo Add support for ~~float~~ **BigInt** multiplication
 * @deprecated Use \`multiplyBigInt\` for values larger than \`Number.MAX_SAFE_INTEGER\`
 */
export const multiply = (x: number, y: number): number => {
  return x * y;
};`,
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
        <CodeMirror
          path="index.ts"
          theme={oneDark}
          onInput={({ path, source }) => setFiles(path, source)}
        />
        <h1>math.ts</h1>
        <CodeMirror
          path="math.ts"
          theme={oneDark}
          onInput={({ path, source }) => setFiles(path, source)}
        />
      </LSPProvider>
    </div>
  )
}

export default App
