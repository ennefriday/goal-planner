import { describe, expect, it } from 'vitest'
import { commandOf, isTyping, type Pressed } from './commands'

const press = (key: string, code = '', held: Partial<Pressed> = {}): Pressed => ({
  key,
  code,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...held,
})
const does = (pressed: Pressed, mac = false) => commandOf(pressed, mac, 8)

describe('search', () => {
  it('is Ctrl+K, and Cmd+K on a Mac, where Ctrl+K deletes text', () => {
    expect(does(press('k', 'KeyK', { ctrlKey: true }))).toEqual({ does: 'search' })
    expect(does(press('k', 'KeyK', { metaKey: true }), true)).toEqual({ does: 'search' })
    expect(does(press('k', 'KeyK', { ctrlKey: true }), true)).toBeNull()
    expect(does(press('k', 'KeyK', { metaKey: true }))).toBeNull()
    expect(does(press('K', 'KeyK', { ctrlKey: true, shiftKey: true }))).toBeNull()
    expect(does(press('k', 'KeyK'))).toBeNull()
  })

  it('is found by its place on a layout without Latin letters', () => {
    expect(does(press('л', 'KeyK', { ctrlKey: true }))).toEqual({ does: 'search' })
  })
})

describe('single keys', () => {
  it('follow the letter on the key, wherever it sits', () => {
    expect(does(press('n', 'KeyL'))).toEqual({ does: 'task' })
    expect(does(press('T', 'KeyT', { shiftKey: true }))).toEqual({ does: 'today' })
    expect(does(press('b', 'KeyN'))).toBeNull()
    expect(does(press('т', 'KeyN'))).toEqual({ does: 'task' })
  })

  it('open places by number, also where the top row types other signs', () => {
    expect(does(press('1', 'Digit1'))).toEqual({ does: 'place', at: 0 })
    expect(does(press('8', 'Numpad8'))).toEqual({ does: 'place', at: 7 })
    expect(does(press('&', 'Digit1'))).toEqual({ does: 'place', at: 0 })
    expect(does(press('1', 'Digit1', { shiftKey: true }))).toEqual({ does: 'place', at: 0 })
    expect(does(press('!', 'Digit1', { shiftKey: true }))).toBeNull()
    expect(does(press('9', 'Digit9'))).toBeNull()
    expect(does(press('0', 'Digit0'))).toBeNull()
    expect(does(press('End', 'Numpad1'))).toBeNull()
  })

  it('list themselves on the question mark', () => {
    expect(does(press('?', 'Slash', { shiftKey: true }))).toEqual({ does: 'list' })
    expect(does(press('?', 'Comma'))).toEqual({ does: 'list' })
  })

  it('do nothing with Ctrl, Alt or Cmd held', () => {
    for (const held of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      expect(does(press('n', 'KeyN', held))).toBeNull()
      expect(does(press('1', 'Digit1', held))).toBeNull()
    }
  })
})

describe('typing', () => {
  const on = (tagName: string, more: object = {}) =>
    ({ tagName, ...more }) as unknown as EventTarget

  it('is in any field or editor', () => {
    expect(isTyping(on('INPUT', { type: 'text' }))).toBe(true)
    expect(isTyping(on('INPUT', { type: 'date' }))).toBe(true)
    expect(isTyping(on('TEXTAREA'))).toBe(true)
    expect(isTyping(on('SELECT'))).toBe(true)
    expect(isTyping(on('DIV', { isContentEditable: true }))).toBe(true)
  })

  it('is not on a tick box, a button or the page', () => {
    expect(isTyping(on('INPUT', { type: 'checkbox' }))).toBe(false)
    expect(isTyping(on('BUTTON'))).toBe(false)
    expect(isTyping(null)).toBe(false)
  })
})
