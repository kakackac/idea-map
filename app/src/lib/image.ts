/** Shrinks a chosen photo so it fits in device storage: a JPEG data URL whose longest side is at most `max`. */
export function shrinkImage(file: File, max = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.onload = () => {
      const im = new Image()
      im.onerror = () => reject(new Error('not an image'))
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height))
        const cv = document.createElement('canvas')
        cv.width = Math.max(1, Math.round(im.width * k))
        cv.height = Math.max(1, Math.round(im.height * k))
        const ctx = cv.getContext('2d')
        if (!ctx) return reject(new Error('no canvas'))
        ctx.drawImage(im, 0, 0, cv.width, cv.height)
        resolve(cv.toDataURL('image/jpeg', 0.8))
      }
      im.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
