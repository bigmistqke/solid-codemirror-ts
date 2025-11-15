/**
 * Test function with comprehensive markdown examples
 * 
 * # Markdown Test Suite
 * 
 * This documentation includes a comprehensive set of markdown examples.
 * 
 * ## Text Formatting
 * 
 * - **Bold text** using double asterisks
 * - *Italic text* using single asterisks
 * - ***Bold and italic*** combined
 * - ~~Strikethrough text~~ using tildes
 * - `Inline code` with backticks
 * 
 * ## Links and Images
 * 
 * [Regular link](https://example.com)
 * [Link with title](https://example.com "Example Title")
 * ![Alt text for image](https://via.placeholder.com/150)
 * 
 * ## Lists
 * 
 * ### Unordered List
 * * First item
 * * Second item
 *   * Nested item
 *   * Another nested item
 * * Third item
 * 
 * ### Ordered List
 * 1. First step
 * 2. Second step
 *    1. Sub-step A
 *    2. Sub-step B
 * 3. Third step
 * 
 * ### Task List
 * - [x] Completed task
 * - [ ] Incomplete task
 * - [x] Another completed task
 * 
 * ## Blockquotes
 * 
 * > This is a blockquote
 * > It can span multiple lines
 * >
 * > > And can be nested
 * > > Like this
 * 
 * ## Code Blocks
 * 
 * ```javascript
 * // JavaScript code block
 * function greet(name) {
 *   return `Hello, ${name}!`;
 * }
 * ```
 * 
 * ```typescript
 * // TypeScript code block
 * interface User {
 *   name: string;
 *   age: number;
 * }
 * ```
 * 
 * ## Tables
 * 
 * | Header 1 | Header 2 | Header 3 |
 * |----------|----------|----------|
 * | Cell 1   | Cell 2   | Cell 3   |
 * | Cell 4   | Cell 5   | Cell 6   |
 * 
 * ## Horizontal Rule
 * 
 * ---
 * 
 * ## Mixed Content
 * 
 * Here's a paragraph with **bold text**, *italic text*, and `inline code`.
 * You can also use [links](https://example.com) within paragraphs.
 * 
 * @param {string} input - The input value
 * @param {number} count - The count with `inline code`
 * @returns {string} The result as a **formatted** string
 * 
 * @example
 * Basic usage with inline code:
 * ```javascript
 * const result = testMarkdown('hello', 5);
 * console.log(result); // Output: "hello (5 times)"
 * ```
 * 
 * @example
 * Advanced usage with **emphasis** and *italics*:
 * ```typescript
 * // Using with TypeScript types
 * const data: string = testMarkdown('world', 3);
 * ```
 * 
 * @see {@link https://commonmark.org/} CommonMark specification
 * @see [Markdown Guide](https://www.markdownguide.org/) for more examples
 * 
 * @todo Add support for ~~more~~ features
 * @deprecated Use `newTestMarkdown` instead - this will be removed in v2.0
 */
export function testMarkdown(input: string, count: number): string {
  return `${input} (${count} times)`;
}