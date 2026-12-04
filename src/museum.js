import * as THREE from 'three'
import { exhibits } from './content.js'

const WIDTH = 6
const HEIGHT = 3.6
const LENGTH = 10
const SEGMENTS = 6

export class Museum {
  constructor(scene, renderer) {
    this.scene = scene
    this.maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    this.textures = new Map()
    this.poolCursor = 0
    this.segments = []
    this.interactables = []

    this.group = new THREE.Group()
    scene.add(this.group)

    this.buildShared()
    this.buildLighting()
    this.buildSegments()
  }

  buildShared() {
    this.floorGeo = new THREE.PlaneGeometry(WIDTH, LENGTH)
    this.ceilGeo = new THREE.PlaneGeometry(WIDTH, LENGTH)
    this.wallGeo = new THREE.PlaneGeometry(LENGTH, HEIGHT)
    this.runnerGeo = new THREE.PlaneGeometry(2.2, LENGTH)
    this.lightGeo = new THREE.PlaneGeometry(2.6, 1.1)
    this.picGeo = new THREE.PlaneGeometry(2.2, 1.5)
    this.frameGeo = new THREE.BoxGeometry(2.44, 1.74, 0.09)

    const wallTex = createWallTexture()
    wallTex.wrapS = THREE.RepeatWrapping
    wallTex.wrapT = THREE.RepeatWrapping
    wallTex.repeat.set(LENGTH / 2, 1)
    wallTex.colorSpace = THREE.SRGBColorSpace
    wallTex.anisotropy = this.maxAniso

    const floorTex = createFloorTexture()
    floorTex.wrapS = THREE.RepeatWrapping
    floorTex.wrapT = THREE.RepeatWrapping
    floorTex.repeat.set(WIDTH / 2, LENGTH / 2)
    floorTex.colorSpace = THREE.SRGBColorSpace
    floorTex.anisotropy = this.maxAniso

    const runnerTex = createRunnerTexture()
    runnerTex.colorSpace = THREE.SRGBColorSpace
    runnerTex.anisotropy = this.maxAniso

    this.wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.86,
      metalness: 0.04
    })
    this.floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.32,
      metalness: 0.12
    })
    this.ceilMat = new THREE.MeshStandardMaterial({
      color: 0xf1e8d6,
      roughness: 1,
      metalness: 0
    })
    this.runnerMat = new THREE.MeshStandardMaterial({
      map: runnerTex,
      roughness: 0.95,
      metalness: 0
    })
    this.frameMat = new THREE.MeshStandardMaterial({
      color: 0xc29a46,
      metalness: 0.45,
      roughness: 0.34,
      emissive: 0x3a2a0c,
      emissiveIntensity: 0.42
    })

    const lightTex = createLightTexture()
    lightTex.colorSpace = THREE.SRGBColorSpace
    this.lightMat = new THREE.MeshBasicMaterial({
      map: lightTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.75
    })
  }

  buildLighting() {
    this.scene.add(new THREE.AmbientLight(0xfff3df, 0.75))
    this.scene.add(new THREE.HemisphereLight(0xfff8ec, 0xbfa985, 0.85))

    const key = new THREE.DirectionalLight(0xfff0d2, 1.55)
    key.position.set(4, 10, 6)
    this.scene.add(key)

    const fill = new THREE.DirectionalLight(0xffe6c2, 0.5)
    fill.position.set(-5, 5, -7)
    this.scene.add(fill)
  }

  buildSegments() {
    for (let i = 0; i < SEGMENTS; i += 1) {
      const seg = new THREE.Group()
      seg.position.z = -(i + 0.5) * LENGTH
      this.addShell(seg)
      this.addExhibits(seg)
      this.group.add(seg)
      this.segments.push(seg)
      this.assign(seg)
    }
  }

  addShell(seg) {
    const floor = new THREE.Mesh(this.floorGeo, this.floorMat)
    floor.rotation.x = -Math.PI / 2
    seg.add(floor)

    const runner = new THREE.Mesh(this.runnerGeo, this.runnerMat)
    runner.rotation.x = -Math.PI / 2
    runner.position.y = 0.02
    seg.add(runner)

    const ceil = new THREE.Mesh(this.ceilGeo, this.ceilMat)
    ceil.rotation.x = Math.PI / 2
    ceil.position.y = HEIGHT
    seg.add(ceil)

    const left = new THREE.Mesh(this.wallGeo, this.wallMat)
    left.rotation.y = Math.PI / 2
    left.position.set(-WIDTH / 2, HEIGHT / 2, 0)
    seg.add(left)

    const right = new THREE.Mesh(this.wallGeo, this.wallMat)
    right.rotation.y = -Math.PI / 2
    right.position.set(WIDTH / 2, HEIGHT / 2, 0)
    seg.add(right)

    const lamp = new THREE.Mesh(this.lightGeo, this.lightMat)
    lamp.rotation.x = Math.PI / 2
    lamp.position.set(0, HEIGHT - 0.05, 0)
    seg.add(lamp)
  }

  addExhibits(seg) {
    const slots = []
    const defs = [
      { side: 'left', z: LENGTH * 0.25 },
      { side: 'right', z: -LENGTH * 0.25 }
    ]

    for (const def of defs) {
      const group = new THREE.Group()
      const frame = new THREE.Mesh(this.frameGeo, this.frameMat)

      const pictureMat = new THREE.MeshBasicMaterial({ toneMapped: false })
      const picture = new THREE.Mesh(this.picGeo, pictureMat)
      picture.position.z = 0.065

      group.add(frame)
      group.add(picture)

      if (def.side === 'left') {
        group.position.set(-WIDTH / 2 + 0.02, 1.72, def.z)
        group.rotation.y = Math.PI / 2
      } else {
        group.position.set(WIDTH / 2 - 0.02, 1.72, def.z)
        group.rotation.y = -Math.PI / 2
      }

      seg.add(group)
      slots.push({ picture })
      this.interactables.push(picture)
    }

    seg.userData.slots = slots
  }

  getTexture(index) {
    if (this.textures.has(index)) return this.textures.get(index)

    const item = exhibits[index]
    const canvas = drawExhibit(item, 512, 350)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = this.maxAniso
    this.textures.set(index, tex)
    return tex
  }

  assign(seg) {
    for (const slot of seg.userData.slots) {
      const index = this.poolCursor % exhibits.length
      this.poolCursor += 1

      const pic = slot.picture
      pic.material.map = this.getTexture(index)
      pic.material.needsUpdate = true
      pic.userData.index = index
    }
  }

  update(playerZ) {
    let front = Infinity
    for (const seg of this.segments) {
      if (seg.position.z < front) front = seg.position.z
    }

    for (const seg of this.segments) {
      if (playerZ < seg.position.z - LENGTH / 2) {
        seg.position.z = front - LENGTH
        front = seg.position.z
        this.assign(seg)
      }
    }
  }
}

function createWallTexture() {
  const w = 512
  const h = 768
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, '#f6f0e3')
  grad.addColorStop(0.5, '#ece2d0')
  grad.addColorStop(1, '#dbcdb3')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  for (let px = 0; px < w; px += 256) {
    ctx.strokeStyle = 'rgba(146, 116, 68, 0.22)'
    ctx.lineWidth = 2
    ctx.strokeRect(px + 36, 82, 184, 300)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.lineWidth = 1
    ctx.strokeRect(px + 39, 85, 178, 294)

    ctx.strokeStyle = 'rgba(146, 116, 68, 0.2)'
    ctx.lineWidth = 2
    ctx.strokeRect(px + 36, 470, 184, 170)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'
    ctx.lineWidth = 1
    ctx.strokeRect(px + 39, 473, 178, 164)
  }

  for (let x = 0; x <= w; x += 256) {
    ctx.strokeStyle = 'rgba(120, 95, 55, 0.16)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, h)
    ctx.stroke()
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
  ctx.fillRect(0, 0, w, 26)
  ctx.strokeStyle = 'rgba(169, 133, 74, 0.4)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 30)
  ctx.lineTo(w, 30)
  ctx.stroke()

  ctx.fillStyle = 'rgba(120, 95, 55, 0.1)'
  ctx.fillRect(0, 540, w, 16)
  ctx.strokeStyle = 'rgba(169, 133, 74, 0.45)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 542)
  ctx.lineTo(w, 542)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, 546)
  ctx.lineTo(w, 546)
  ctx.stroke()

  ctx.fillStyle = 'rgba(120, 95, 55, 0.16)'
  ctx.fillRect(0, h - 34, w, 34)
  ctx.strokeStyle = 'rgba(169, 133, 74, 0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, h - 36)
  ctx.lineTo(w, h - 36)
  ctx.stroke()

  return new THREE.CanvasTexture(canvas)
}

function createFloorTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  const tile = size / 2
  for (let ty = 0; ty < 2; ty += 1) {
    for (let tx = 0; tx < 2; tx += 1) {
      const light = (tx + ty) % 2 === 0
      const base = light ? '#efe7d7' : '#e4d8c2'
      ctx.fillStyle = base
      ctx.fillRect(tx * tile, ty * tile, tile, tile)

      for (let v = 0; v < 5; v += 1) {
        const x0 = tx * tile + Math.random() * tile
        const y0 = ty * tile + Math.random() * tile
        ctx.strokeStyle = light
          ? 'rgba(150, 128, 96, 0.16)'
          : 'rgba(120, 100, 70, 0.18)'
        ctx.lineWidth = 0.6 + Math.random() * 1.4
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.bezierCurveTo(
          x0 + (Math.random() - 0.5) * 90,
          y0 + (Math.random() - 0.5) * 90,
          x0 + (Math.random() - 0.5) * 140,
          y0 + (Math.random() - 0.5) * 140,
          x0 + (Math.random() - 0.5) * 180,
          y0 + (Math.random() - 0.5) * 180
        )
        ctx.stroke()
      }

      const sheen = ctx.createLinearGradient(
        tx * tile,
        ty * tile,
        tx * tile + tile,
        ty * tile + tile
      )
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)')
      sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)')
      sheen.addColorStop(1, 'rgba(140, 118, 84, 0.08)')
      ctx.fillStyle = sheen
      ctx.fillRect(tx * tile, ty * tile, tile, tile)
    }
  }

  ctx.strokeStyle = 'rgba(150, 128, 96, 0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(tile, 0)
  ctx.lineTo(tile, size)
  ctx.moveTo(0, tile)
  ctx.lineTo(size, tile)
  ctx.stroke()

  return new THREE.CanvasTexture(canvas)
}

function createRunnerTexture() {
  const w = 256
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const base = ctx.createLinearGradient(0, 0, w, 0)
  base.addColorStop(0, '#532528')
  base.addColorStop(0.5, '#63302f')
  base.addColorStop(1, '#532528')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  for (let y = 0; y < h; y += 4) {
    ctx.strokeStyle = y % 8 === 0 ? 'rgba(255, 220, 200, 0.03)' : 'rgba(0, 0, 0, 0.04)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  const border = '#c8a55e'
  ctx.strokeStyle = border
  ctx.lineWidth = 4
  ctx.strokeRect(10, 0, w - 20, h)
  ctx.lineWidth = 1.5
  ctx.strokeRect(22, 0, w - 44, h)

  for (let block = 0; block < 4; block += 1) {
    const cy = block * 256 + 128
    const cx = w / 2

    ctx.strokeStyle = 'rgba(200, 165, 94, 0.65)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx, cy - 52)
    ctx.lineTo(cx + 34, cy)
    ctx.lineTo(cx, cy + 52)
    ctx.lineTo(cx - 34, cy)
    ctx.closePath()
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(cx, cy, 7, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(200, 165, 94, 0.3)'
    ctx.beginPath()
    ctx.moveTo(cx - 60, cy)
    ctx.lineTo(cx - 44, cy)
    ctx.moveTo(cx + 44, cy)
    ctx.lineTo(cx + 60, cy)
    ctx.stroke()
  }

  return new THREE.CanvasTexture(canvas)
}

function createLightTexture() {
  const w = 256
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2)
  grad.addColorStop(0, 'rgba(255, 248, 232, 1)')
  grad.addColorStop(0.25, 'rgba(255, 241, 214, 0.72)')
  grad.addColorStop(0.6, 'rgba(255, 235, 200, 0.18)')
  grad.addColorStop(1, 'rgba(255, 235, 200, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  return new THREE.CanvasTexture(canvas)
}

function drawExhibit(item, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const accent = item.accent || '#a9854a'

  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#faf4e7')
  bg.addColorStop(0.55, '#f1e7d4')
  bg.addColorStop(1, '#e6d8bf')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  const glow = ctx.createRadialGradient(w * 0.78, h * 0.24, 6, w * 0.78, h * 0.24, w * 0.7)
  glow.addColorStop(0, hexA(accent, 0.18))
  glow.addColorStop(1, hexA(accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = 'rgba(169, 133, 74, 0.75)'
  ctx.lineWidth = 3
  ctx.strokeRect(12, 12, w - 24, h - 24)

  ctx.strokeStyle = 'rgba(120, 95, 55, 0.35)'
  ctx.lineWidth = 1
  ctx.strokeRect(24, 24, w - 48, h - 48)

  ctx.save()
  ctx.strokeStyle = hexA(accent, 0.55)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(w * 0.79, h * 0.42, h * 0.24, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w * 0.79, h * 0.42, h * 0.15, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(w * 0.62, h * 0.6)
  ctx.lineTo(w * 0.96, h * 0.26)
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = '#8a6a2f'
  ctx.font = '600 15px Georgia, serif'
  drawSpaced(ctx, item.kind.toUpperCase(), 44, 84, 3.6)

  ctx.fillStyle = '#3a3125'
  ctx.font = '500 46px Georgia, "Times New Roman", serif'
  wrapText(ctx, item.title, 44, 160, w * 0.54, 54)

  ctx.fillStyle = 'rgba(90, 74, 50, 0.75)'
  ctx.font = '400 18px Inter, Arial, sans-serif'
  ctx.fillText(item.meta, 44, h - 48)

  return canvas
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ')
  let line = ''
  let cursor = y

  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor)
      line = word
      cursor += lineHeight
    } else {
      line = test
    }
  }

  if (line) ctx.fillText(line, x, cursor)
}

function drawSpaced(ctx, text, x, y, spacing) {
  let cursor = x
  for (const ch of text) {
    ctx.fillText(ch, cursor, y)
    cursor += ctx.measureText(ch).width + spacing
  }
}

function hexA(hex, alpha) {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  const num = parseInt(full, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
