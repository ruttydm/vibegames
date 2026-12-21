import type { GameState, GameConfig, Snake, Food, Position } from './engine'

export class SnakeRenderer {
  private ctx: CanvasRenderingContext2D
  private config: GameConfig

  private board = '#1a1f33'
  private boardAlt = '#1f253c'
  private food = '#ff5a45'
  private bonus = '#ffcf21'

  constructor(canvas: HTMLCanvasElement, config: GameConfig) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Failed to get canvas context')
    this.ctx = ctx
    this.config = config

    // Set canvas size
    canvas.width = config.gridWidth * config.cellSize
    canvas.height = config.gridHeight * config.cellSize
  }

  render(state: GameState) {
    this.drawBoard()
    this.drawFood(state.food)
    state.snakes.forEach(snake => this.drawSnake(snake))
  }

  private drawBoard() {
    const { gridWidth, gridHeight, cellSize } = this.config
    const { ctx } = this
    ctx.fillStyle = this.board
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.fillStyle = this.boardAlt
    for (let y = 0; y < gridHeight; y++) {
      for (let x = y % 2; x < gridWidth; x += 2) ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize)
    }
  }

  private center(p: Position): [number, number] {
    const { cellSize } = this.config
    return [(p.x + 0.5) * cellSize, (p.y + 0.5) * cellSize]
  }

  private drawSnake(snake: Snake) {
    const { ctx } = this
    const { cellSize } = this.config
    const head = snake.body[0]
    if (!head) return

    ctx.save()
    ctx.globalAlpha = snake.alive ? 1 : 0.3
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = snake.color
    ctx.lineWidth = cellSize * 0.8
    ctx.beginPath()
    snake.body.forEach((part, i) => {
      const [x, y] = this.center(part)
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.stroke()

    // Back pattern, one spot per segment
    ctx.fillStyle = '#10131f55'
    snake.body.slice(1).forEach((part) => {
      const [x, y] = this.center(part)
      ctx.beginPath()
      ctx.arc(x, y, cellSize * 0.16, 0, Math.PI * 2)
      ctx.fill()
    })

    const [x, y] = this.center(head)
    ctx.translate(x, y)
    ctx.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[snake.direction])
    ctx.fillStyle = snake.color
    ctx.beginPath()
    ctx.arc(0, 0, cellSize * 0.52, 0, Math.PI * 2)
    ctx.fill()
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fdfaf0'
      ctx.beginPath()
      ctx.arc(cellSize * 0.12, side * cellSize * 0.24, cellSize * 0.18, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#10131f'
      ctx.beginPath()
      ctx.arc(cellSize * 0.18, side * cellSize * 0.24, cellSize * 0.09, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawFood(foods: Food[]) {
    const { ctx } = this
    const { cellSize } = this.config
    for (const { position, value } of foods) {
      const [x, y] = this.center(position)
      ctx.fillStyle = value > 1 ? this.bonus : this.food
      ctx.beginPath()
      ctx.arc(x, y + cellSize * 0.04, cellSize * (value > 1 ? 0.42 : 0.34), 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#8ed04b'
      ctx.lineWidth = cellSize * 0.1
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x, y - cellSize * 0.26)
      ctx.lineTo(x + cellSize * 0.14, y - cellSize * 0.42)
      ctx.stroke()
      ctx.fillStyle = '#fdfaf0cc'
      ctx.beginPath()
      ctx.arc(x - cellSize * 0.12, y - cellSize * 0.08, cellSize * 0.07, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
