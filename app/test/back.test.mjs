import assert from 'node:assert/strict'
import { test } from 'node:test'
// Node.js removes the types itself.
import { pressBack } from '../src/back.ts'

const press = ({ layer, history }) => {
  const done = []
  pressBack({
    closeOpenLayer: () => { done.push('escape'); return layer },
    canGoBack: () => history,
    goBack: () => done.push('back'),
    leaveApp: () => done.push('leave'),
  })
  return done
}

test('Back first closes what is open', () => {
  assert.deepEqual(press({ layer: true, history: true }), ['escape'])
})
test('Back then goes to the previous page', () => {
  assert.deepEqual(press({ layer: false, history: true }), ['escape', 'back'])
})
test('Back leaves the app on the first page', () => {
  assert.deepEqual(press({ layer: false, history: false }), ['escape', 'leave'])
})
