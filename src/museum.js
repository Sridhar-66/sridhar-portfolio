import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { exhibits } from './content.js'

const WIDTH = 6
const HEIGHT = 3.6
const LENGTH = 10
const SEGMENTS = 10
const RECYCLE_DISTANCE = 44

const PALETTES = [
  ['#b08d4f', '#7d5a3a', '#d9c9a8', '#3f4a4a', '#f2ebdc'],
  ['#8fa3a0', '#5f7772', '#cfd8d2', '#2f3b3a', '#eef1ec'],
  ['#c08a7a', '#8a5a4e', '#e6c9bd', '#4a3b39', '#f5ece5'],
  ['#8a94b8', '#5a6588', '#cdd3e6', '#333a4a', '#eceef5'],
  ['#b49bb5', '#7d6580', '#e0d3e0', '#3e3540', '#f2edf2'],
  ['#b7a06a', '#7f6c40', '#e0d4b2', '#3a3527', '#f4efe0']
]

export class Museum {
  constructor(scene, renderer) {
    this.scene = scene
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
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
    this.picGeo = new THREE.PlaneGeometry(2.18, 1.48)
    this.frameGeo = createFrameGeometry(2.5, 1.8, 0.16, 0.14)
    this.cofferGeo = createFrameGeometry(2.9, 1.4, 0.07, 0.05)
    this.bulbGeo = new THREE.SphereGeometry(0.055, 12, 8)
    this.glowGeo = new THREE.PlaneGeometry(1.1, 1.1)

    const wallTex = createWallTexture()
    wallTex.wrapS = THREE.RepeatWrapping
    wallTex.wrapT = THREE.RepeatWrapping
    wallTex.repeat.set(LENGTH / 2, 1)
    wallTex.colorSpace = THREE.SRGBColorSpace
    wallTex.anisotropy = this.maxAniso

    const wallBump = createBumpTexture()
    wallBump.wrapS = THREE.RepeatWrapping
    wallBump.wrapT = THREE.RepeatWrapping
    wallBump.repeat.set(LENGTH, 2)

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
      bumpMap: wallBump,
      bumpScale: 0.035,
      roughness: 0.82,
      metalness: 0.03
    })
    this.floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.26,
      metalness: 0.16
    })
    this.ceilMat = new THREE.MeshStandardMaterial({
      color: 0xf2e9d7,
      roughness: 0.95,
      metalness: 0
    })
    this.runnerMat = new THREE.MeshStandardMaterial({
      map: runnerTex,
      roughness: 0.96,
      metalness: 0
    })
    this.frameMat = new THREE.MeshStandardMaterial({
      color: 0xc29a46,
      metalness: 0.5,
      roughness: 0.3,
      emissive: 0x3a2a0c,
      emissiveIntensity: 0.4
    })
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0xf1e8d7,
      roughness: 0.62,
      metalness: 0.04
    })
    this.goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xb08d4f,
      metalness: 0.55,
      roughness: 0.28,
      emissive: 0x2a1f0a,
      emissiveIntensity: 0.3
    })
    this.bulbMat = new THREE.MeshBasicMaterial({
      color: 0xfff2d2,
      toneMapped: false
    })

    const glowTex = createGlowTexture()
    glowTex.colorSpace = THREE.SRGBColorSpace
    this.glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.65
    })

    const lightTex = createLightTexture()
    lightTex.colorSpace = THREE.SRGBColorSpace
    this.lightMat = new THREE.MeshBasicMaterial({
      map: lightTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.7
    })

    this.trimLeft = createTrimGeometries(-1)
    this.trimRight = createTrimGeometries(1)
  }

  buildLighting() {
    this.scene.add(new THREE.AmbientLight(0xfff3df, 0.6))
    this.scene.add(new THREE.HemisphereLight(0xfff8ec, 0xbfa985, 0.75))

    const key = new THREE.DirectionalLight(0xfff0d2, 1.4)
    key.position.set(4, 10, 6)
    this.scene.add(key)

    const fill = new THREE.DirectionalLight(0xffe6c2, 0.4)
    fill.position.set(-5, 5, -7)
    this.scene.add(fill)

    const rim = new THREE.DirectionalLight(0xdfe6ff, 0.2)
    rim.position.set(0, 3, 8)
    this.scene.add(rim)
  }

  buildSegments() {
    for (let i = 0; i < SEGMENTS; i += 1) {
      const seg = new THREE.Group()
      seg.position.z = (i - (SEGMENTS - 1) / 2) * LENGTH
      this.addShell(seg, -1)
      this.addShell(seg, 1)
      this.addExhibits(seg)
      this.addLamp(seg)
      this.group.add(seg)
      this.segments.push(seg)
      this.assign(seg)
    }
  }

  addShell(seg, side) {
    if (side === -1) {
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
    }

    const wall = new THREE.Mesh(this.wallGeo, this.wallMat)
    wall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2
    wall.position.set((side * WIDTH) / 2, HEIGHT / 2, 0)
    seg.add(wall)

    const trims = side === -1 ? this.trimLeft : this.trimRight

    const cream = new THREE.Mesh(trims.cream, this.trimMat)
    seg.add(cream)

    const gold = new THREE.Mesh(trims.gold, this.goldTrimMat)
    seg.add(gold)

    const bulb = new THREE.Mesh(this.bulbGeo, this.bulbMat)
    bulb.position.set(side * (WIDTH / 2 - 0.23), 2.52, 0)
    seg.add(bulb)

    const glow = new THREE.Mesh(this.glowGeo, this.glowMat)
    glow.position.set(side * (WIDTH / 2 - 0.25), 2.52, 0)
    glow.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2
    seg.add(glow)
  }

  addLamp(seg) {
    const coffer = new THREE.Mesh(this.cofferGeo, this.goldTrimMat)
    coffer.rotation.x = Math.PI / 2
    coffer.position.y = HEIGHT - 0.02
    seg.add(coffer)

    const lamp = new THREE.Mesh(this.lightGeo, this.lightMat)
    lamp.rotation.x = Math.PI / 2
    lamp.position.set(0, HEIGHT - 0.06, 0)
    seg.add(lamp)
  }

  addExhibits(seg) {
    const slots = []
    const defs = [
      { side: -1, z: LENGTH * 0.25 },
      { side: 1, z: -LENGTH * 0.25 }
    ]

    for (const def of defs) {
      const group = new THREE.Group()
      const frame = new THREE.Mesh(this.frameGeo, this.frameMat)

      const pictureMat = new THREE.MeshBasicMaterial({ toneMapped: false })
      const picture = new THREE.Mesh(this.picGeo, pictureMat)
      picture.position.z = 0

      group.add(frame)
      group.add(picture)

      group.position.set(def.side * (WIDTH / 2 - 0.02), 1.72, def.z)
      group.rotation.y = def.side === -1 ? Math.PI / 2 : -Math.PI / 2

      seg.add(group)
      slots.push({ picture })
      this.interactables.push(picture)
    }

    seg.userData.slots = slots
  }

  getTexture(index) {
    if (this.textures.has(index)) return this.textures.get(index)

    const item = exhibits[index]
    const canvas = drawExhibit(item, index, 768, 522)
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
    for (let iteration = 0; iteration < SEGMENTS; iteration += 1) {
      let minCenter = Infinity
      let maxCenter = -Infinity

      for (const seg of this.segments) {
        if (seg.position.z < minCenter) minCenter = seg.position.z
        if (seg.position.z > maxCenter) maxCenter = seg.position.z
      }

      const frontEdge = minCenter - LENGTH / 2
      const backEdge = maxCenter + LENGTH / 2
      const ahead = playerZ - frontEdge
      const behind = backEdge - playerZ

      if (ahead < RECYCLE_DISTANCE && behind > RECYCLE_DISTANCE + LENGTH) {
        const seg = this.segments.find((s) => s.position.z === maxCenter)
        seg.position.z = minCenter - LENGTH
        this.assign(seg)
        continue
      }

      if (behind < RECYCLE_DISTANCE && ahead > RECYCLE_DISTANCE + LENGTH) {
        const seg = this.segments.find((s) => s.position.z === minCenter)
        seg.position.z = maxCenter + LENGTH
        this.assign(seg)
        continue
      }

      break
    }
  }
}

function createTrimGeometries(side) {
  const creamParts = [
    { size: [0.12, 0.24, LENGTH], pos: [side * (WIDTH / 2 - 0.06), 0.12, 0] },
    { size: [0.16, 0.2, LENGTH], pos: [side * (WIDTH / 2 - 0.07), HEIGHT - 0.1, 0] },
    { size: [0.18, HEIGHT - 0.4, 0.36], pos: [side * (WIDTH / 2 - 0.09), 1.8, 0] }
  ]

  const goldParts = [
    { size: [0.08, 0.08, LENGTH], pos: [side * (WIDTH / 2 - 0.04), 1.0, 0] },
    { size: [0.04, 0.4, 0.14], pos: [side * (WIDTH / 2 - 0.2), 2.5, 0] }
  ]

  return {
    cream: mergeParts(creamParts),
    gold: mergeParts(goldParts)
  }
}

function mergeParts(parts) {
  const geometries = parts.map((part) => {
    const geo = new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2])
    geo.translate(part.pos[0], part.pos[1], part.pos[2])
    return geo
  })
  const merged = mergeGeometries(geometries)
  for (const geo of geometries) geo.dispose()
  return merged
}

function createFrameGeometry(w, h, border, depth) {
  const shape = new THREE.Shape()
  const hw = w / 2
  const hh = h / 2

  shape.moveTo(-hw, -hh)
  shape.lineTo(hw, -hh)
  shape.lineTo(hw, hh)
  shape.lineTo(-hw, hh)
  shape.lineTo(-hw, -hh)

  const hole = new THREE.Path()
  const iw = hw - border
  const ih = hh - border
  hole.moveTo(-iw, -ih)
  hole.lineTo(-iw, ih)
  hole.lineTo(iw, ih)
  hole.lineTo(iw, -ih)
  hole.lineTo(-iw, -ih)
  shape.holes.push(hole)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.025,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 4
  })
  geo.center()
  return geo
}

function createWallTexture() {
  const w = 1024
  const h = 1536
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 0, h)
  grad.addColorStop(0, '#f7f1e4')
  grad.addColorStop(0.5, '#ede3d1')
  grad.addColorStop(1, '#dccfb5')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  for (let px = 0; px < w; px += 512) {
    const panel = ctx.createLinearGradient(px, 0, px + 512, 0)
    panel.addColorStop(0, 'rgba(120, 95, 55, 0.06)')
    panel.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)')
    panel.addColorStop(1, 'rgba(120, 95, 55, 0.06)')
    ctx.fillStyle = panel
    ctx.fillRect(px + 70, 150, 372, 620)

    ctx.strokeStyle = 'rgba(146, 116, 68, 0.2)'
    ctx.lineWidth = 3
    ctx.strokeRect(px + 70, 150, 372, 620)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.lineWidth = 1
    ctx.strokeRect(px + 75, 155, 362, 610)

    const lower = ctx.createLinearGradient(px, 0, px + 512, 0)
    lower.addColorStop(0, 'rgba(120, 95, 55, 0.08)')
    lower.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)')
    lower.addColorStop(1, 'rgba(120, 95, 55, 0.08)')
    ctx.fillStyle = lower
    ctx.fillRect(px + 70, 960, 372, 340)

    ctx.strokeStyle = 'rgba(146, 116, 68, 0.18)'
    ctx.lineWidth = 3
    ctx.strokeRect(px + 70, 960, 372, 340)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineWidth = 1
    ctx.strokeRect(px + 75, 965, 362, 330)
  }

  for (let x = 0; x <= w; x += 512) {
    ctx.strokeStyle = 'rgba(120, 95, 55, 0.14)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, h)
    ctx.stroke()
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
  ctx.fillRect(0, 0, w, 54)

  ctx.fillStyle = 'rgba(120, 95, 55, 0.1)'
  ctx.fillRect(0, 1078, w, 26)

  ctx.fillStyle = 'rgba(120, 95, 55, 0.16)'
  ctx.fillRect(0, h - 72, w, 72)

  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.globalCompositeOperation = 'multiply'
  const pattern = ctx.createPattern(getNoiseCanvas(), 'repeat')
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, w, h)
  ctx.restore()

  return new THREE.CanvasTexture(canvas)
}

function createBumpTexture() {
  const size = 256
  const base = document.createElement('canvas')
  base.width = size
  base.height = size
  const bctx = base.getContext('2d')
  const img = bctx.createImageData(size, size)

  for (let i = 0; i < img.data.length; i += 4) {
    const v = 140 + Math.random() * 70
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  bctx.putImageData(img, 0, 0)

  const out = document.createElement('canvas')
  out.width = size
  out.height = size
  const octx = out.getContext('2d')
  octx.filter = 'blur(2px)'
  octx.drawImage(base, 0, 0)

  return new THREE.CanvasTexture(out)
}

function createFloorTexture() {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  const tile = size / 2
  for (let ty = 0; ty < 2; ty += 1) {
    for (let tx = 0; tx < 2; tx += 1) {
      const light = (tx + ty) % 2 === 0
      ctx.fillStyle = light ? '#f0e8d8' : '#e4d8c2'
      ctx.fillRect(tx * tile, ty * tile, tile, tile)

      for (let v = 0; v < 14; v += 1) {
        const x0 = tx * tile + Math.random() * tile
        const y0 = ty * tile + Math.random() * tile
        ctx.strokeStyle = light
          ? `rgba(150, 128, 96, ${0.05 + Math.random() * 0.12})`
          : `rgba(120, 100, 70, ${0.06 + Math.random() * 0.12})`
        ctx.lineWidth = 0.5 + Math.random() * 2
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.bezierCurveTo(
          x0 + (Math.random() - 0.5) * 180,
          y0 + (Math.random() - 0.5) * 180,
          x0 + (Math.random() - 0.5) * 300,
          y0 + (Math.random() - 0.5) * 300,
          x0 + (Math.random() - 0.5) * 380,
          y0 + (Math.random() - 0.5) * 380
        )
        ctx.stroke()
      }

      const sheen = ctx.createLinearGradient(
        tx * tile,
        ty * tile,
        tx * tile + tile,
        ty * tile + tile
      )
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
      sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)')
      sheen.addColorStop(1, 'rgba(140, 118, 84, 0.1)')
      ctx.fillStyle = sheen
      ctx.fillRect(tx * tile, ty * tile, tile, tile)
    }
  }

  ctx.strokeStyle = 'rgba(150, 128, 96, 0.45)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(tile, 0)
  ctx.lineTo(tile, size)
  ctx.moveTo(0, tile)
  ctx.lineTo(size, tile)
  ctx.stroke()

  return new THREE.CanvasTexture(canvas)
}

function createRunnerTexture() {
  const w = 512
  const h = 2048
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const base = ctx.createLinearGradient(0, 0, w, 0)
  base.addColorStop(0, '#4f2225')
  base.addColorStop(0.5, '#653231')
  base.addColorStop(1, '#4f2225')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)

  for (let y = 0; y < h; y += 3) {
    ctx.strokeStyle = y % 6 === 0 ? 'rgba(255, 220, 200, 0.025)' : 'rgba(0, 0, 0, 0.05)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  ctx.strokeStyle = '#c8a55e'
  ctx.lineWidth = 8
  ctx.strokeRect(20, 0, w - 40, h)
  ctx.lineWidth = 3
  ctx.strokeRect(44, 0, w - 88, h)

  for (let block = 0; block < 8; block += 1) {
    const cy = block * 256 + 128
    const cx = w / 2

    ctx.strokeStyle = 'rgba(200, 165, 94, 0.7)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(cx, cy - 66)
    ctx.lineTo(cx + 42, cy)
    ctx.lineTo(cx, cy + 66)
    ctx.lineTo(cx - 42, cy)
    ctx.closePath()
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(cx, cy, 9, 0, Math.PI * 2)
    ctx.stroke()

    for (const dir of [-1, 1]) {
      ctx.strokeStyle = 'rgba(200, 165, 94, 0.45)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(cx + dir * 74, cy, 22, dir === -1 ? -Math.PI / 2 : Math.PI / 2, dir === -1 ? Math.PI / 2 : (3 * Math.PI) / 2)
      ctx.stroke()
    }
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
  grad.addColorStop(0.6, 'rgba(255, 235, 200, 0.16)')
  grad.addColorStop(1, 'rgba(255, 235, 200, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  return new THREE.CanvasTexture(canvas)
}

function createGlowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255, 240, 205, 1)')
  grad.addColorStop(0.3, 'rgba(255, 230, 185, 0.55)')
  grad.addColorStop(0.7, 'rgba(255, 225, 175, 0.12)')
  grad.addColorStop(1, 'rgba(255, 225, 175, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  return new THREE.CanvasTexture(canvas)
}

let noiseCanvas = null

function getNoiseCanvas() {
  if (noiseCanvas) return noiseCanvas

  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(size, size)

  for (let i = 0; i < img.data.length; i += 4) {
    const v = 210 + Math.random() * 45
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = Math.random() * 24
  }
  ctx.putImageData(img, 0, 0)
  noiseCanvas = canvas
  return canvas
}

function drawExhibit(item, index, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const palette = PALETTES[index % PALETTES.length]
  const rand = seeded(index * 9973 + 17)

  const paper = ctx.createLinearGradient(0, 0, w, h)
  paper.addColorStop(0, '#fbf6ea')
  paper.addColorStop(0.6, '#f3ead7')
  paper.addColorStop(1, '#e8dac0')
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, w, h)

  const marginX = 48
  const artY = 44
  const artH = h - 44 - 170
  const artW = w - marginX * 2

  drawArtwork(ctx, { x: marginX, y: artY, w: artW, h: artH }, palette, index % 4, rand)

  ctx.strokeStyle = 'rgba(120, 95, 55, 0.4)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(marginX - 1, artY - 1, artW + 2, artH + 2)

  const shadow = ctx.createLinearGradient(0, artY + artH, 0, artY + artH + 26)
  shadow.addColorStop(0, 'rgba(90, 70, 40, 0.16)')
  shadow.addColorStop(1, 'rgba(90, 70, 40, 0)')
  ctx.fillStyle = shadow
  ctx.fillRect(marginX, artY + artH, artW, 26)

  const labelY = artY + artH

  ctx.fillStyle = '#8a6a2f'
  ctx.font = '600 15px Georgia, serif'
  drawSpaced(ctx, item.kind.toUpperCase(), marginX, labelY + 42, 3.6)

  ctx.fillStyle = '#3a3125'
  ctx.font = '500 32px Georgia, "Times New Roman", serif'
  wrapText(ctx, item.title, marginX, labelY + 86, artW, 36)

  ctx.fillStyle = 'rgba(90, 74, 50, 0.72)'
  ctx.font = '400 16px Inter, Arial, sans-serif'
  ctx.fillText(item.meta, marginX, h - 28)

  const accentX = marginX + artW - 10
  ctx.fillStyle = palette[3]
  ctx.beginPath()
  ctx.arc(accentX, labelY + 42, 5, 0, Math.PI * 2)
  ctx.fill()

  drawPaperGrain(ctx, w, h)
  drawVignette(ctx, w, h)

  return canvas
}

function drawArtwork(ctx, rect, palette, style, rand) {
  const { x, y, w, h } = rect

  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = palette[4]
  ctx.fillRect(x, y, w, h)

  if (style === 0) {
    ctx.save()
    ctx.filter = 'blur(9px)'
    const bands = 3 + Math.floor(rand() * 2)
    let cursor = y - 10
    for (let i = 0; i < bands; i += 1) {
      const bh = (h / bands) * (0.85 + rand() * 0.4)
      ctx.fillStyle = hexA(palette[i % 3], 0.85)
      ctx.fillRect(x - 24, cursor, w + 48, bh + 20)
      cursor += bh
    }
    ctx.restore()

    ctx.strokeStyle = hexA(palette[3], 0.45)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x + w * (0.35 + rand() * 0.3), y)
    ctx.lineTo(x + w * (0.35 + rand() * 0.3), y + h)
    ctx.stroke()
  } else if (style === 1) {
    const cx = x + w * (0.32 + rand() * 0.36)
    const cy = y + h * (0.38 + rand() * 0.24)
    const rings = 5 + Math.floor(rand() * 4)
    for (let i = rings; i > 0; i -= 1) {
      ctx.beginPath()
      ctx.arc(cx, cy, (i / rings) * Math.min(w, h) * 0.56, 0, Math.PI * 2)
      ctx.strokeStyle = hexA(palette[i % 3], 0.55)
      ctx.lineWidth = 2 + i * 1.1
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, Math.min(w, h) * 0.11, 0, Math.PI * 2)
    ctx.fillStyle = hexA(palette[1], 0.85)
    ctx.fill()

    ctx.strokeStyle = hexA(palette[3], 0.4)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x + w * 0.76, y)
    ctx.lineTo(x + w * 0.76, y + h)
    ctx.stroke()
  } else if (style === 2) {
    const strokes = 4 + Math.floor(rand() * 4)
    ctx.lineCap = 'round'
    for (let i = 0; i < strokes; i += 1) {
      const y0 = y + h * (0.12 + rand() * 0.76)
      const amp = h * (0.08 + rand() * 0.26)
      ctx.beginPath()
      ctx.moveTo(x - 12, y0)
      ctx.bezierCurveTo(
        x + w * 0.3,
        y0 - amp,
        x + w * 0.62,
        y0 + amp,
        x + w + 12,
        y0 + (rand() - 0.5) * amp
      )
      ctx.strokeStyle = hexA(palette[i % 3], 0.5)
      ctx.lineWidth = 8 + rand() * 26
      ctx.stroke()
    }
  } else {
    const cx = x + w * (0.24 + rand() * 0.4)
    const cy = y + h * (0.3 + rand() * 0.3)

    ctx.fillStyle = hexA(palette[0], 0.85)
    ctx.beginPath()
    ctx.arc(cx, cy, Math.min(w, h) * 0.28, Math.PI, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = hexA(palette[1], 0.72)
    ctx.fillRect(x + w * 0.08, y + h * 0.56, w * 0.26, h * 0.32)

    ctx.strokeStyle = hexA(palette[3], 0.65)
    ctx.lineWidth = 3
    ctx.strokeRect(x + w * 0.5, y + h * 0.14, w * 0.36, h * 0.5)

    ctx.fillStyle = hexA(palette[2], 0.6)
    ctx.beginPath()
    ctx.moveTo(x + w * 0.54, y + h * 0.78)
    ctx.lineTo(x + w * 0.72, y + h * 0.46)
    ctx.lineTo(x + w * 0.9, y + h * 0.78)
    ctx.closePath()
    ctx.fill()
  }

  const gloss = ctx.createLinearGradient(x, y, x + w, y + h)
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0)')
  gloss.addColorStop(1, 'rgba(60, 45, 25, 0.1)')
  ctx.fillStyle = gloss
  ctx.fillRect(x, y, w, h)

  ctx.restore()
}

function drawPaperGrain(ctx, w, h) {
  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = ctx.createPattern(getNoiseCanvas(), 'repeat')
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

function drawVignette(ctx, w, h) {
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, w * 0.72)
  vg.addColorStop(0, 'rgba(80, 60, 35, 0)')
  vg.addColorStop(1, 'rgba(80, 60, 35, 0.16)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, w, h)
}

function seeded(seed) {
  let a = seed
  return function random() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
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
