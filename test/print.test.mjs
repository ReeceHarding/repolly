// How questions and answers are shown to people.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byWord, call, drifted, onlyRounding, plainest, told } from '../lib/print.mjs'

const v = (x) => ({ v: JSON.stringify(x) })

test('writes a call the way a person would type it', () => {
  assert.equal(call('f', [{ $nan: 1 }, { $date: 0 }, 'a']), 'f(NaN, new Date("1970-01-01"), "a")')
  assert.equal(call('f', [{ $err: { message: 'no', name: 'TypeError' } }]), 'f(new TypeError("no"))')
  assert.equal(call('f', [{ $date: 9e15 }]), 'f(new Date(NaN))')
  assert.equal(call('f', [{ a: 1, 'b-c': [true, null] }]), 'f({ a: 1, "b-c": [true, null] })')
})
test('two answers that differ never look alike, however long they are', () => {
  assert.deepEqual(told([v(1), v(2)]), ['1', '2'])
  const long = (end) => v({ first: 'x'.repeat(60), second: 'y'.repeat(60), last: end })
  const [a, b] = told([long('red'), long('blue')])
  assert.match(a, /red/)
  assert.match(b, /blue/)
  assert.ok(a.length < 80)
  const [c, d] = told([v({ slug: 'one', a: 'a'.repeat(70) }), v({ slug: 'one', a: 'a'.repeat(70), more: 1 })])
  assert.notEqual(c, d)
  assert.match(d, /more/)
})
test('versions that say the same are shown once', () => {
  assert.deepEqual(byWord([[1, 2], [3], [4]], [v(true), v(false), v(true)]), [
    ['true', [1, 2, 4]],
    ['false', [3]],
  ])
})
test('the plainest example wins, and what concerns most functions comes first', () => {
  const odd = [['\u001b[31m'], [v(1), v(2)]]
  const plain = [['hello'], [v(1), v(2)]]
  assert.equal(plainest([odd, plain]), plain)
  const small = { versions: [[1], [2]], show: [plain] }
  const big = {
    versions: [
      [3, 4, 5],
      [6, 7],
    ],
    show: [plain],
  }
  const strange = {
    versions: [
      [8, 9, 10],
      [11, 12, 13],
    ],
    show: [odd],
  }
  assert.deepEqual(drifted([strange, small, big]), [big, small, strange])
})

test('knows two numbers that were only rounded on two sides of an edge', () => {
  const both = (a, b) => onlyRounding([[1], [{ v: a }, { v: b }]])
  assert.ok(both('9999.00005', '9999.00005001'))
  assert.ok(both('{"x":-251189,"y":9}', '{"x":-251189,"y":9.00000000003}'))
  assert.ok(both('23201340163524428', '23201340163524424'))
  for (const [a, b] of [
    ['1798288387606', '1798288387607'],
    ['0.25', '0.2500001'],
    ['"9999.00005"', '"9999.00005001"'],
    ['[1.5]', '[1.5,2]'],
    ['{"x":1.5}', '{"y":1.5}'],
    ['null', '0.5'],
    ['1.5', '1.5'],
  ])
    assert.ok(!both(a, b), `${a} and ${b}`)
  const apart = [{ versions: [[0], [1]], show: [[[1], [{ v: '9999.00005' }, { v: '9999.00005001' }]]] }]
  assert.deepEqual(drifted(apart), [])
})
