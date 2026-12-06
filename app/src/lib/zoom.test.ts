import { keepPoint, pinchZoom } from './zoom'

test('spreading two fingers to twice the distance doubles the zoom, within limits', () => {
  expect(pinchZoom(0.6, 100, 200)).toBe(1.2)
  expect(pinchZoom(1, 100, 1000)).toBe(2)
  expect(pinchZoom(1, 100, 10)).toBe(0.4)
  expect(pinchZoom(1, 0, 10)).toBe(1)
})

test('the spot under the fingers stays under the fingers', () => {
  // A point 500 into the note, seen 100 from the frame's edge, at zoom 2 needs the note scrolled to 900.
  expect(keepPoint(500, 2, 100)).toBe(900)
  expect(keepPoint(10, 1, 100)).toBe(0)
})
