<script setup lang="ts">
/** The party's printed backdrop: flat spotlights, stars and a skyline, plus the mirror ball on the landing page. */
const props = defineProps<{ hero?: boolean; burst?: boolean; compact?: boolean }>()
const canvas = ref<HTMLCanvasElement>()
let frame = 0
onMounted(() => {
  const el = canvas.value!
  const c = el.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const [ink, paper, sun, pink, ice] = ['#151a2e', '#fdfaf0', '#ffcf21', '#ff74b8', '#7fe3ee']
  const inks = [sun, pink, ice, paper, '#8a55e0']
  let seed = 217
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const stars = Array.from({ length: 30 }, (_, i) => ({ x: rand(), y: rand() * 0.84, r: 4 + rand() * 11, color: [sun, sun, paper, pink][i % 4]! }))
  const towers = Array.from({ length: 46 }, (_, i) => ({ x: i / 45, h: 0.03 + rand() * 0.13, w: 0.02 + rand() * 0.02, roof: rand() > 0.8 }))
  const tiles = Array.from({ length: 400 }, () => inks[Math.floor(rand() * inks.length)]!)

  function star(x: number, y: number, r: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const q = i % 2 ? r * 0.32 : r
      c.lineTo(x + Math.sin(i * Math.PI / 4) * q, y - Math.cos(i * Math.PI / 4) * q)
    }
    c.fill()
  }
  // Mirrored latitude bands on a turning sphere, printed on an ink disc.
  function ball(x: number, y: number, r: number, t: number) {
    c.fillStyle = paper
    c.fillRect(x - r * 0.03, 0, r * 0.06, y)
    c.fillStyle = sun
    c.fillRect(x - r * 0.18, y - r * 1.16, r * 0.36, r * 0.2)
    c.save()
    c.translate(x, y)
    c.fillStyle = ink
    c.beginPath()
    c.arc(0, r * 0.08, r * 1.05, 0, Math.PI * 2)
    c.arc(0, 0, r * 1.05, 0, Math.PI * 2)
    c.fill()
    c.rotate(-0.24)
    c.scale(r, r)
    const bands = 11
    for (let i = 0; i < bands; i++) {
      const a = (i * Math.PI) / bands - Math.PI / 2
      const b = a + (Math.PI / bands) * 0.88
      const n = Math.max(6, Math.round(22 * Math.cos((a + b) / 2)))
      for (let j = 0; j < n; j++) {
        const lon = (j * 2 * Math.PI) / n + i * 0.35 + t * 0.22
        const end = lon + ((2 * Math.PI) / n) * 0.88
        if (Math.cos((lon + end) / 2) < 0.06) continue
        const lit = Math.hypot(Math.cos(a) * Math.sin(lon) + 0.35, Math.sin(a) + 0.35) < 0.4
        c.fillStyle = lit ? paper : tiles[i * 31 + j]!
        c.beginPath()
        c.moveTo(Math.cos(a) * Math.sin(lon), Math.sin(a))
        c.lineTo(Math.cos(a) * Math.sin(end), Math.sin(a))
        c.lineTo(Math.cos(b) * Math.sin(end), Math.sin(b))
        c.lineTo(Math.cos(b) * Math.sin(lon), Math.sin(b))
        c.fill()
      }
    }
    c.restore()
    star(x - r * 0.55, y - r * 0.52, r * (0.3 + 0.05 * Math.sin(t * 2)), paper)
    star(x + r * 0.7, y + r * 0.36, r * (0.22 + 0.04 * Math.cos(t * 2.4)), paper)
  }
  let last = -1000
  function render(ms: number) {
    frame = requestAnimationFrame(render)
    if (ms - last < (reduced.matches ? 500 : props.compact ? 65 : 32)) return
    last = ms
    const box = el.getBoundingClientRect()
    if (box.bottom < 0 || box.top > innerHeight) return
    const t = reduced.matches ? 1.5 : ms / 1000
    const w = el.clientWidth,
      h = el.clientHeight,
      d = Math.min(devicePixelRatio, 1.5)
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
    }
    c.setTransform(d, 0, 0, d, 0, 0)
    c.fillStyle = '#4a1c9c'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const x = w * (0.5 + 0.46 * side)
        const top = x - side * h * (0.1 + i * 0.42 + Math.sin(t * 0.35 + i * 2) * 0.14)
        c.fillStyle = i % 2 ? '#6330bd' : '#5726ad'
        c.beginPath()
        c.moveTo(x - 8, h)
        c.lineTo(top - h * 0.12, 0)
        c.lineTo(top + h * 0.12, 0)
        c.lineTo(x + 8, h)
        c.fill()
      }
    }
    const few = props.compact ? 9 : stars.length
    for (const [i, s] of stars.slice(0, few).entries()) {
      // Stars stay clear of the words: right half on the landing page, sides on a TV, top and bottom on a phone.
      const x = props.compact || (props.hero && w < 760) ? s.x : props.hero ? 0.5 + s.x / 2 : s.x < 0.5 ? s.x * 0.36 : 1 - (1 - s.x) * 0.36
      const y = !props.compact ? s.y : i % 2 ? 0.07 + s.y * 0.1 : 0.86 + s.y * 0.13
      star(x * w, y * h, s.r * (0.8 + 0.3 * Math.sin(t * 1.4 + i * 2)), s.color)
    }
    if (!props.compact) {
      if (props.hero) {
        if (w < 760) ball(w / 2, h * 0.5, Math.min(w * 0.3, h * 0.34), t)
        else ball(w * 0.74, h * 0.47, Math.min(w * 0.2, h * 0.36), t)
      }
      for (const tower of towers) {
        const x = Math.round(tower.x * w),
          y = Math.round(h - h * tower.h * (0.3 + Math.abs(tower.x - 0.5) * 1.8)),
          width = Math.ceil(Math.max(16, tower.w * w))
        c.fillStyle = ink
        c.fillRect(x, y, width, h)
        if (tower.roof) c.fillRect(x + width * 0.43, y - 16, 3, 18)
        c.fillStyle = sun
        for (let j = 5; j < width - 6; j += 9)
          for (let k = 8; k < h - y; k += 12) if (Math.sin(j * 73 + k + tower.x * 99) > 0.45) c.fillRect(x + j, y + k, 4, 5)
      }
    }
    if (!reduced.matches && props.burst) {
      for (let i = 0; i < 7; i++) {
        const time = t * 0.6 + i * 0.618
        const age = time % 1
        const x = w * (i % 2 ? 0.84 : 0.16) + Math.sin(Math.floor(time) * 41 + i) * w * 0.12
        const y = h * (0.33 + 0.21 * Math.cos(i * 13 + Math.floor(time) * 8))
        const reach = Math.min(w, h) * 0.2 * (1 - (1 - age) ** 3)
        c.strokeStyle = inks[(Math.floor(time) + i) % 4]!
        c.lineWidth = Math.max(0.1, 9 * (1 - age))
        c.lineCap = 'round'
        c.beginPath()
        for (let j = 0; j < 14; j++) {
          const a = j * Math.PI / 7, r = reach * (j % 2 ? 0.7 : 1)
          c.moveTo(x + Math.sin(a) * r * (0.35 + age * 0.5), y + Math.cos(a) * r * (0.35 + age * 0.5))
          c.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r)
        }
        c.stroke()
      }
    }
  }
  render(0)
})
onUnmounted(() => cancelAnimationFrame(frame))
</script>
<template><canvas ref="canvas" class="sky" aria-hidden="true" /></template>
