import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preferReducedMotion } from '../src/motion.ts'
import { backOverVideo, mediaKeyAction, movesToPlayButton } from '../src/player.ts'

const playing = { panelOpen: false, controlFocused: false, controlsShown: false, paused: false }

test('Back hides the controls before it leaves the video', () => {
  assert.equal(backOverVideo({ ...playing, controlFocused: true, controlsShown: true }), 'hide controls')
  assert.equal(backOverVideo({ ...playing, controlsShown: true }), 'hide controls')
  assert.equal(backOverVideo(playing), 'leave video')
})

test('Back can always leave a paused video, whose controls may stay', () => {
  const paused = { ...playing, controlsShown: true, paused: true }
  assert.equal(backOverVideo({ ...paused, controlFocused: true }), 'hide controls')
  assert.equal(backOverVideo(paused), 'leave video')
})

test('Back closes an open panel first', () => {
  assert.equal(backOverVideo({ ...playing, panelOpen: true, controlFocused: true }), 'close panel')
})

test('answers only the question about reduced motion', () => {
  const matchMedia = preferReducedMotion(media => ({ media, matches: false }))
  assert.equal(matchMedia('(prefers-reduced-motion: reduce)').matches, true)
  assert.equal(matchMedia('(max-width: 600px)').matches, false)
})

test('the row of buttons lies between the timeline and the suggestions', () => {
  assert.equal(movesToPlayButton('ArrowDown', 'timeline'), true)
  assert.equal(movesToPlayButton('ArrowUp', 'suggestions'), true)
  assert.equal(movesToPlayButton('ArrowUp', 'timeline'), false)
  assert.equal(movesToPlayButton('ArrowDown', 'suggestions'), false)
  assert.equal(movesToPlayButton('ArrowLeft', 'timeline'), false)
  assert.equal(movesToPlayButton('ArrowDown', null), false)
})

test('knows the play and pause keys of LG remotes', () => {
  assert.equal(mediaKeyAction(415), 'play')
  assert.equal(mediaKeyAction(19), 'pause')
  assert.equal(mediaKeyAction(13), null)
})
