// The searchable select of admin.js, run in a DOM. Boxes are set by hand: happy-dom has no layout.
import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN_JS } from '../src/static/js'

const PANEL = 300
const LIST = 250

let window: any
let toggleTop = 100
let viewport: any
/** How far the browser draws fixed boxes from where it measures (iOS with the keyboard open). */
let panned = 0

const $ = (sel: string) => window.document.querySelector(sel)
const isOpen = () => !$('.select-search-panel').classList.contains('hidden')
const px = (v: string) => Number.parseFloat(v)

beforeEach(() => {
  toggleTop = 100
  panned = 0
  window = new Window({ width: 390, height: 800, url: 'http://localhost/' })
  viewport = Object.assign(new window.EventTarget(), { pageTop: 0, height: 800 })
  Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  const options = Array.from({ length: 12 }, (_, i) => `<option value="${i}">Post ${i}</option>`).join('')
  window.document.body.innerHTML = `<form><select id="id_post">${options}</select></form>`
  new Function(
    'window',
    'document',
    'Node',
    'Event',
    'Option',
    'getComputedStyle',
    'navigator',
    'location',
    ADMIN_JS,
  )(
    window,
    window.document,
    window.Node,
    window.Event,
    window.Option,
    window.getComputedStyle.bind(window),
    window.navigator,
    window.location,
  )
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'))

  const list = $('.select-search-list')
  const listHeight = () => Math.min(LIST, px(list.style.maxHeight || String(LIST)))
  $('.select-search-toggle').getBoundingClientRect = () => ({
    top: toggleTop,
    bottom: toggleTop + 40,
    left: 20,
    width: 350,
  })
  Object.defineProperty(list, 'offsetHeight', { get: listHeight })
  $('.select-search-panel').getBoundingClientRect = () => ({
    top: px($('.select-search-panel').style.top) - panned,
    left: px($('.select-search-panel').style.left),
  })
  Object.defineProperty($('.select-search-panel'), 'offsetHeight', {
    get: () => PANEL - LIST + listHeight(),
  })
})
afterEach(() => window.happyDOM.close())

describe('searchable select', () => {
  it('stays open and follows its toggle when the page scrolls (iOS opening the keyboard)', () => {
    $('.select-search-toggle').click()
    expect(isOpen()).toBe(true)
    expect(px($('.select-search-panel').style.top)).toBe(140)

    toggleTop = 60
    window.document.dispatchEvent(new window.Event('scroll'))
    expect(isOpen()).toBe(true)
    expect(px($('.select-search-panel').style.top)).toBe(100)
  })

  it('stays open when the window resizes (Android opening the keyboard)', () => {
    $('.select-search-toggle').click()
    window.dispatchEvent(new window.Event('resize'))
    expect(isOpen()).toBe(true)
  })

  it('keeps the list in the space the keyboard leaves, and gives it back afterwards', () => {
    $('.select-search-toggle').click()
    viewport.height = 340
    viewport.dispatchEvent(new window.Event('resize'))
    // 340 visible - 140 (bottom of the toggle) = 200 for the panel, 50 of it around the list
    expect($('.select-search-list').style.maxHeight).toBe('150px')
    viewport.height = 800
    viewport.dispatchEvent(new window.Event('resize'))
    expect($('.select-search-list').style.maxHeight).toBe('')
  })

  it('sits under its toggle when the browser places fixed boxes elsewhere (iOS)', () => {
    $('.select-search-toggle').click()
    toggleTop = 60
    panned = 83
    viewport.dispatchEvent(new window.Event('scroll'))
    expect($('.select-search-panel').getBoundingClientRect().top).toBe(100)
  })

  it('opens above a toggle near the bottom', () => {
    toggleTop = 700
    $('.select-search-toggle').click()
    expect(px($('.select-search-panel').style.top)).toBe(400)
  })

  it('picks an option, then stops following', () => {
    $('.select-search-toggle').click()
    window.document.dispatchEvent(new window.Event('scroll'))
    window.document.querySelectorAll('.select-search-list li')[3].click()
    expect($('#id_post').value).toBe('3')
    expect(isOpen()).toBe(false)
    const top = $('.select-search-panel').style.top
    toggleTop = 300
    window.dispatchEvent(new window.Event('resize'))
    expect($('.select-search-panel').style.top).toBe(top)
  })

  it('still closes on a press outside and on Escape', () => {
    $('.select-search-toggle').click()
    window.document.body.dispatchEvent(new window.Event('mousedown', { bubbles: true }))
    expect(isOpen()).toBe(false)
    $('.select-search-toggle').click()
    $('.select-search-panel input').dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    expect(isOpen()).toBe(false)
  })
})
