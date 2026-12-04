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
    this.buildDust()
  }

  buildShared() {
    this.floorGeo = new THREE.PlaneGeometry(WIDTH, LENGTH)
    this.ceilGeo = new THREE.PlaneGeometry(WIDTH, LENGTH)
    this.wallGeo = new THREE.PlaneGeometry(LENGTH, HEIGHT)
    this.lightGeo = new THREE.PlaneGeometry(2.6, 1.1)
    this.picGeo = new THREE.PlaneGeometry(2.2, 1.5)
    this.frameGeo = new THREE.BoxGeometry(2.44, 1.74, 0.08)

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

    this.wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
      metalness: 0.04
    })
    this.floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.55,
      metalness: 0.25
    })
    this.ceilMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a10,
      roughness: 1,
      metalness: 0
    })
    this.frameMat = new THREE.MeshStandardMaterial({
      color: 0x241f16,
      metalness: 0.6,
      roughness: 0.42,
      emissive: 0x1a1408,
      emissiveIntensity: 0.7
    })

    const lightTex = createLightTexture()
    lightTex.colorSpace = THREE.SRGBColorSpace
    this.lightMat = new THREE.MeshBasicMaterial({
      map: lightTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.95
    })
  }

  buildLighting() {
    this.scene.add(new THREE.AmbientLight(0x34344a, 0.85))
    this.scene.add(new THREE.HemisphereLight(0x6a6a86, 0x08080c, 0.7))

    const key = new THREE.DirectionalLight(0xffe3bc, 1.1)
    key.position.set(3, 9, 5)
    this.scene.add(key)

    const fill = new THREE.DirectionalLight(0x8090c0, 0.35)
    fill.position.set(-4, 4, -6)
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
      picture.position.z = 0.06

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

  buildDust() {
    const count = 220
    const positions = new Float32Array(count * 3)

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * WIDTH
      positions[i * 3 + 1] = 0.2 + Math.random() * (HEIGHT - 0.4)
      positions[i * 3 + 2] = -30 + Math.random() * 40
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

    const mat = new THREE.PointsMaterial({
      color: 0xffe9c4,
      size: 0.022,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    })

    this.dust = new THREE.Points(geo, mat)
    this.scene.add(this.dust)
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

    if (this.dust) {
      this.dust.position.z = playerZ
      this.dust.rotation.y += 0.0006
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
  grad.addColorStop(0, '#0d0d13')
  grad.addColorStop(0.5, '#181820')
  grad.addColorStop(1, '#101016')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  for (let x = 0; x <= w; x += 256) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, h)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + 4.5, 0)
    ctx.lineTo(x + 4.5, h)
    ctx.stroke()
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
  ctx.fillRect(0, h * 0.74, w, h * 0.26)

  ctx.strokeStyle = 'rgba(217, 184, 121, 0.1)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, h * 0.74)
  ctx.lineTo(w, h * 0.74)
  ctx.stroke()

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.fillRect(0, h - 34, w, 34)

  return new THREE.CanvasTexture(canvas)
}

function createFloorTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#0b0b10'
  ctx.fillRect(0, 0, size, size)

  const tile = size / 2
  for (let ty = 0; ty < 2; ty += 1) {
    for (let tx = 0; tx < 2; tx += 1) {
      const shade = 14 + Math.floor(Math.random() * 6)
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 4})`
      ctx.fillRect(tx * tile + 3, ty * tile + 3, tile - 6, tile - 6)

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)'
      ctx.lineWidth = 1
      ctx.strokeRect(tx * tile + 8, ty * tile + 8, tile - 16, tile - 16)
    }
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(tile, 0)
  ctx.lineTo(tile, size)
  ctx.moveTo(0, tile)
  ctx.lineTo(size, tile)
  ctx.stroke()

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
  grad.addColorStop(0, 'rgba(255, 246, 224, 1)')
  grad.addColorStop(0.22, 'rgba(255, 236, 198, 0.8)')
  grad.addColorStop(0.55, 'rgba(255, 224, 170, 0.22)')
  grad.addColorStop(1, 'rgba(255, 224, 170, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  return new THREE.CanvasTexture(canvas)
}

function drawExhibit(item, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const accent = item.accent || '#d9b879'

  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#1c1b22')
  bg.addColorStop(1, '#0c0c11')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  const glow = ctx.createRadialGradient(w * 0.78, h * 0.2, 4, w * 0.78, h * 0.2, w * 0.72)
  glow.addColorStop(0, hexA(accent, 0.3))
  glow.addColorStop(1, hexA(accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = hexA(accent, 0.55)
  ctx.lineWidth = 2
  ctx.strokeRect(11, 11, w - 22, h - 22)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)'
  ctx.lineWidth = 1
  ctx.strokeRect(23, 23, w - 46, h - 46)

  ctx.save()
  ctx.strokeStyle = hexA(accent, 0.5)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(w * 0.8, h * 0.44, h * 0.26, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w * 0.8, h * 0.44, h * 0.15, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(w * 0.62, h * 0.62)
  ctx.lineTo(w * 0.98, h * 0.26)
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = accent
  ctx.font = '600 15px Inter, Arial, sans-serif'
  drawSpaced(ctx, item.kind.toUpperCase(), 42, 82, 3.2)

  ctx.fillStyle = '#f4efe6'
  ctx.font = '500 46px Georgia, "Times New Roman", serif'
  wrapText(ctx, item.title, 42, 158, w * 0.56, 54)

  ctx.fillStyle = 'rgba(244, 239, 230, 0.62)'
  ctx.font = '400 18px Inter, Arial, sans-serif'
  ctx.fillText(item.meta, 42, h - 48)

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
