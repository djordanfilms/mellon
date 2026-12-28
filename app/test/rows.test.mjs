import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findInNextRow, groupRows } from '../src/rows.ts'

const SCREEN = 1280
// Like the browser's DOMRect, whose values are getters that a copy would lose.
class Rect {
  #values
  constructor(...values) { this.#values = values }
  get left() { return this.#values[0] }
  get top() { return this.#values[1] }
  get right() { return this.#values[0] + this.#values[2] }
  get bottom() { return this.#values[1] + this.#values[3] }
}
const box = (left, top, width = 200, height = 200) => new Rect(left, top, width, height)
const button = box(1100, 0, 150, 40)
const shortRow = [box(100, 100), box(320, 100)]
// Goes on beyond the screen
const longRow = [box(100, 400), box(320, 400), box(1000, 400), box(1300, 400)]
const stops = [button, ...shortRow, ...longRow]

test('groups what is level with each other', () => {
  assert.deepEqual(groupRows(stops), [[0], [1, 2], [3, 4, 5, 6]])
  // A toggle beside smaller buttons
  assert.deepEqual(groupRows([box(0, 0, 40, 36), box(100, 4, 30, 30), box(0, 50, 40, 36)]), [[0, 1], [2]])
})

test('goes to the next row, even if nothing there is in line', () => {
  assert.equal(findInNextRow(button, stops.slice(1), true, SCREEN), 1)
  assert.equal(findInNextRow(longRow[2], [button, ...shortRow], false, SCREEN), 2)
})

test('goes to the closest video that shows', () => {
  assert.equal(findInNextRow(box(1140, 340, 110, 40), longRow, true, SCREEN), 2)
  assert.equal(findInNextRow(shortRow[0], longRow, true, SCREEN), 0)
})

test('leaves the ends of the page to OpenTubeX', () => {
  assert.equal(findInNextRow(button, stops.slice(1), false, SCREEN), -1)
  assert.equal(findInNextRow(longRow[0], [button, ...shortRow, ...longRow.slice(1)], true, SCREEN), -1)
})
