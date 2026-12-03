import { chartRows } from './chart'

test('chartRows keeps only rows with a number', () => {
  expect(chartRows([['A', '3'], ['B', 'x'], ['C', '1,200']])).toEqual([['A', 3], ['C', 1200]])
})

test('chartRows of nothing is empty', () => {
  expect(chartRows(undefined)).toEqual([])
})
