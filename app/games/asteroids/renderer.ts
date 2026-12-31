// Asteroids Game Renderer

import type { GameState, Ship, Asteroid, Bullet, Particle } from './engine'

export interface RenderConfig {
  shipColor: string
  asteroidColor: string
  bulletColor: string
  backgroundColor: string
  shipSize: number
}

const DEFAULT_RENDER_CONFIG: RenderConfig = {
  shipColor: '#ff5a45',
  asteroidColor: '#fdfaf0',
  bulletColor: '#ffcf21',
  backgroundColor: '#151a2e',
  shipSize: 15
}

export class AsteroidsRenderer {
  private ctx: CanvasRenderingContext2D
  private config: RenderConfig

  constructor(ctx: CanvasRenderingContext2D, config: Partial<RenderConfig> = {}) {
    this.ctx = ctx
    this.config = { ...DEFAULT_RENDER_CONFIG, ...config }
  }

  render(state: GameState, ships = [state.ship], colors?: string[]): void {
    const { ctx } = this
    const { width, height } = state

    // Clear background
    ctx.fillStyle = this.config.backgroundColor
    ctx.fillRect(0, 0, width, height)

    // Draw stars (static background)
    this.drawStars(width, height)

    // Draw particles
    for (const particle of state.particles) {
      this.drawParticle(particle)
    }

    // Draw asteroids
    for (const asteroid of state.asteroids) {
      this.drawAsteroid(asteroid)
    }

    // Draw bullets
    for (const bullet of state.bullets) {
      this.drawBullet(bullet)
    }

    // Draw ship (if alive)
    if (!state.isGameOver) {
      ships.forEach((ship, i) => {
        if (!ship.away) this.drawShip(ship, colors?.[i])
      })
    }
  }

  private drawStars(width: number, height: number): void {
    const { ctx } = this
    // Use seeded positions based on canvas size
    const seed = width * height
    for (let i = 0; i < 100; i++) {
      const x = ((seed * (i + 1) * 7919) % width)
      const y = ((seed * (i + 1) * 104729) % height)
      const brightness = 0.3 + ((i * 31) % 70) / 100
      ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`
      ctx.fillRect(x, y, 1, 1)
    }
  }

  private drawShip(ship: Ship, color?: string): void {
    const { ctx, config } = this
    const { x, y, angle, thrusting, invulnerable, invulnerableTime } = ship
    const size = config.shipSize

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)

    // Flickering effect when invulnerable
    if (invulnerable && Math.floor(invulnerableTime * 10) % 2 === 0) {
      ctx.globalAlpha = 0.3
    }

    // Ship body (triangle)
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(size, 0)
    ctx.lineTo(-size * 0.7, -size * 0.6)
    ctx.lineTo(-size * 0.4, 0)
    ctx.lineTo(-size * 0.7, size * 0.6)
    ctx.closePath()
    ctx.fillStyle = color ?? config.shipColor
    ctx.fill()
    ctx.strokeStyle = '#fdfaf0'
    ctx.stroke()

    // Thrust flame
    if (thrusting) {
      ctx.strokeStyle = '#ffcf21'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-size * 0.4, -size * 0.3)
      ctx.lineTo(-size * 1.2, 0)
      ctx.lineTo(-size * 0.4, size * 0.3)
      ctx.stroke()
    }

    ctx.restore()
  }

  private drawAsteroid(asteroid: Asteroid): void {
    const { ctx, config } = this
    const { x, y, radius, rotation, vertices } = asteroid

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rotation)

    ctx.strokeStyle = config.asteroidColor
    ctx.lineWidth = 2
    ctx.beginPath()

    const numVertices = vertices.length
    for (let i = 0; i <= numVertices; i++) {
      const angle = (i / numVertices) * Math.PI * 2
      const r = radius * (vertices[i % numVertices] ?? 1)
      const vx = Math.cos(angle) * r
      const vy = Math.sin(angle) * r

      if (i === 0) {
        ctx.moveTo(vx, vy)
      } else {
        ctx.lineTo(vx, vy)
      }
    }

    ctx.closePath()
    ctx.fillStyle = '#2a3252'
    ctx.fill()
    ctx.stroke()

    ctx.restore()
  }

  private drawBullet(bullet: Bullet): void {
    const { ctx, config } = this

    ctx.fillStyle = config.bulletColor
    ctx.beginPath()
    ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawParticle(particle: Particle): void {
    const { ctx } = this
    const alpha = particle.life / particle.maxLife

    ctx.fillStyle = particle.color
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(particle.x, particle.y, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  setConfig(config: Partial<RenderConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
