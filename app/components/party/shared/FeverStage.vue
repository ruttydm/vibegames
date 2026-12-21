<script setup lang="ts">
const props = defineProps<{ hero?: boolean; burst?: boolean; compact?: boolean }>()
const canvas = ref<HTMLCanvasElement>()
let frame = 0
onMounted(() => {
  const el = canvas.value!
  const c = el.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let seed = 217
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const stars = Array.from({ length: 155 }, () => [rand(), rand(), rand()] as const)
  const towers = Array.from({ length: 68 }, (_, i) => ({
    x: i / 67,
    h: 0.02 + rand() * 0.13,
    w: 0.015 + rand() * 0.021,
    roof: rand() > 0.8,
  }))
  const hues = [43, 325, 186, 270, 24]
  function flare(x: number, y: number, r: number) {
    c.save()
    c.translate(x, y)
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(0, -r)
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(0, 0, r, 0)
      c.rotate(Math.PI / 2)
    }
    c.fill()
    c.restore()
  }
  // Project mirrored latitude bands on a rotating sphere. Each tile catches two moving lights.
  function ball(x: number, y: number, r: number, t: number) {
    c.save()
    c.translate(x, y)
    c.fillStyle = '#efe5ff'
    c.fillRect(-1, -y, 2, y)
    c.rotate(-0.27)
    c.scale(r, r)
    c.shadowColor = '#ff76fd'
    c.shadowBlur = 32
    c.fillStyle = '#2e1065'
    c.beginPath()
    c.arc(0, 0, 1, 0, Math.PI * 2)
    c.fill()
    c.shadowBlur = 0
    const bands = 24
    for (let i = 0; i < bands; i++) {
      const a = (i * Math.PI) / bands - Math.PI / 2
      const b = a + (Math.PI / bands) * 0.91
      const n = Math.max(8, Math.round(48 * Math.cos((a + b) / 2)))
      for (let j = 0; j < n; j++) {
        const lon = (j * 2 * Math.PI) / n + t * 0.26
        const end = lon + ((2 * Math.PI) / n) * 0.92
        const z = Math.cos((lon + end) / 2)
        if (z < 0) continue
        const px = Math.cos(a) * Math.sin(lon),
          py = Math.sin(a)
        const beam =
          Math.max(0, 1 - Math.hypot(px + 0.45, py + 0.36)) ** 3 +
          Math.max(0, 1 - Math.hypot(px - 0.45, py - 0.3)) ** 4
        const glint = Math.sin(38 * i + 71 * j + t * 1.6)
        const light = 29 + glint * 14 + beam * 105 + 24 * (1 - z) + Math.cos(py * 12) * 9
        c.fillStyle = 'hsl(' + (265 + px * 73 + py * 25 + glint * 17) + ' 98% ' + light + '%)'
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(Math.cos(a) * Math.sin(end), py)
        c.lineTo(Math.cos(b) * Math.sin(end), Math.sin(b))
        c.lineTo(Math.cos(b) * Math.sin(lon), Math.sin(b))
        c.fill()
      }
    }
    c.strokeStyle = '#ffdcff'
    c.lineWidth = 0.009
    c.beginPath()
    c.arc(0, 0, 1, 0, Math.PI * 2)
    c.stroke()
    flare(-0.48, -0.38, 0.26 + 0.1 * Math.sin(t * 3))
    flare(0.6, 0.21, 0.23)
    flare(0.12, -0.87, 0.13)
    c.restore()
  }
  let last = -100
  function render(ms: number) {
    frame = requestAnimationFrame(render)
    if (ms - last < (reduced.matches ? 500 : props.compact ? 65 : 32)) return
    last = ms
    const t = reduced.matches ? 1.5 : ms / 1000
    const w = el.clientWidth,
      h = el.clientHeight,
      d = Math.min(devicePixelRatio, 1.5)
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
    }
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, w, h)
    for (const [x, y, s] of stars) {
      c.globalAlpha = 0.55 + 0.4 * Math.sin(s * 40 + t * 2)
      if (s > 0.91) flare(x * w, y * h, 3 + s * 4)
      else {
        c.fillStyle = 'white'
        c.fillRect(x * w, y * h, 1 + s, 1 + s)
      }
    }
    c.globalAlpha = 1
    if (!props.compact) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const x = w * (0.5 + 0.47 * side)
          const light = c.createLinearGradient(0, h, 0, 0)
          light.addColorStop(0, '#ffb2fa55')
          light.addColorStop(1, '#968fff00')
          c.fillStyle = light
          c.beginPath()
          c.moveTo(x, h * 0.94)
          const dx = x - side * h * (0.13 + i * 0.27 + Math.sin(t * 0.48 + i) * 0.15)
          c.lineTo(dx - h * 0.08, 0)
          c.lineTo(dx + h * 0.08, 0)
          c.fill()
        }
      }
      if (props.hero) ball(w / 2, h * 0.205, Math.min(w * 0.23, h * 0.168), t)
      for (const tower of towers) {
        const x = tower.x * w,
          y = h - h * tower.h * (0.18 + Math.abs(tower.x - 0.5) * 2),
          width = tower.w * w
        c.fillStyle = '#100b30'
        c.fillRect(x, y, width, h)
        if (tower.roof) c.fillRect(x + width * 0.43, y - 17, 2, 18)
        for (let j = 0; j < width - 5; j += 6)
          for (let k = 5; k < h - y; k += 8) {
            if (Math.sin(j * 73 + k + x) > 0.35) {
              c.fillStyle = k % 3 ? '#ac80ff88' : '#ffb45fa8'
              c.fillRect(x + j + 2, y + k, 2, 4)
            }
          }
      }
    }
    if (!reduced.matches && (props.hero || props.burst)) {
      const count = props.burst ? 9 : 4
      c.globalCompositeOperation = 'lighter'
      for (let i = 0; i < count; i++) {
        const time = t * (props.burst ? 0.64 : 0.32) + i * 0.618
        const age = time % 1
        const x = w * (i % 2 ? 0.84 : 0.16) + Math.sin(Math.floor(time) * 41 + i) * w * 0.11
        const y = h * (0.33 + 0.21 * Math.cos(i * 13 + Math.floor(time) * 8))
        const size = Math.min(w, h) * (props.burst ? 0.24 : 0.16)
        const hue = hues[(Math.floor(time) + i) % hues.length]
        c.strokeStyle = 'hsla(' + hue + ',100%,75%,' + (1 - age) ** 1.5 + ')'
        c.lineWidth = 1.8
        c.beginPath()
        for (let j = 0; j < 64; j++) {
          const r = size * (0.72 + Math.sin(j * 18) * 0.28)
          const dx = r * Math.sin(j * 2.4),
            dy = r * Math.cos(j * 2.4)
          const f = 1 - (1 - age) ** 3
          c.moveTo(x + dx * f, y + dy * f + age * age * r * 0.48)
          c.lineTo(x + dx * f * 0.87, y + dy * f * 0.87 + age * age * r * 0.44)
        }
        c.stroke()
      }
      c.globalCompositeOperation = 'source-over'
    }
  }
  render(0)
})
onUnmounted(() => cancelAnimationFrame(frame))
</script>
<template><canvas ref="canvas" class="sky" aria-hidden="true" /></template>
