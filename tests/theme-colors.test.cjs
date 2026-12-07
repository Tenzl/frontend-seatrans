const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const path = require('node:path')
const { test } = require('node:test')
const tailwind = require('@tailwindcss/postcss')
const postcss = require('postcss')

test('Tailwind compiles the shared palette into valid colors', async () => {
  const from = path.resolve(__dirname, '../app/globals.css')
  const source = await readFile(from, 'utf8')
  const { root } = await postcss([tailwind({ optimize: false })]).process(source, { from })

  const expectedUtilities = [
    ['.bg-primary', 'background-color', 'hsl(var(--primary))'],
    ['.bg-popover', 'background-color', 'hsl(var(--popover))'],
    ['.border-border', 'border-color', 'hsl(var(--border))'],
    ['.text-primary-foreground\\/85', 'color', 'color-mix(in oklab, hsl(var(--primary-foreground)) 85%, transparent)'],
  ]

  for (const [selector, property, value] of expectedUtilities) {
    const values = []
    root.walkRules(selector, (rule) => rule.walkDecls(property, (declaration) => {
      values.push(declaration.value)
    }))
    assert.ok(values.includes(value), `${selector} should emit ${value}. Found: ${values.join(', ')}`)
  }
})
