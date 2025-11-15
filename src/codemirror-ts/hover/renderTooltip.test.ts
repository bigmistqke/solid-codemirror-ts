import { EditorView } from 'codemirror'
import { expect, test } from 'vitest'
import { defaultTooltipRenderer, renderDisplayParts } from './renderTooltip'
/**
 * @vitest-environment happy-dom
 */

test('defaultRenderer', () => {
  const view = new EditorView({})
  expect(
    defaultTooltipRenderer(
      {
        start: 0,
        end: 1,
        typeDef: undefined,
        def: undefined,
        quickInfo: undefined,
      },
      view,
    ),
  ).toHaveProperty('dom')
})

test('renderDisplayParts', () => {
  expect(renderDisplayParts([])).toBeTruthy()
})
