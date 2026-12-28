// Short synthesised sounds, so there are no audio files to download.
let ctx = null

function note(freq, at, length, type = 'square', volume = 0.05) {
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(volume, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + length)
}

const tunes = {
  count: () => note(440, 0, 0.14),
  go: () => note(880, 0, 0.35),
  coin: () => [note(988, 0, 0.07), note(1319, 0.07, 0.2)],
  pickup: () => [note(392, 0, 0.1, 'triangle', 0.14), note(523, 0.1, 0.18, 'triangle', 0.14)],
  drop: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.08, 0.2, 'triangle', 0.14)),
  over: () => [523, 440, 349].forEach((f, i) => note(f, i * 0.18, 0.3, 'triangle', 0.14)),
}

// Browsers only allow sound after a click, so call this from the start button.
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    ctx.resume()
  } catch {
    ctx = null
  }
}

export function play(name) {
  if (ctx) tunes[name]?.()
}
