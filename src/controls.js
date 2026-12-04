import * as THREE from 'three'

const BOUND_X = 2.45
const EYE_HEIGHT = 1.7
const WALK_SPEED = 3.2
const RUN_SPEED = 5.4
const MOUSE_SENS = 0.0023
const TOUCH_SENS = 0.0034

export class Player {
  constructor(camera, canvas) {
    this.camera = camera
    this.canvas = canvas
    this.isTouch = window.matchMedia('(pointer: coarse)').matches
    this.enabled = false
    this.yaw = 0
    this.pitch = 0
    this.velocity = new THREE.Vector3()
    this.keys = new Set()
    this.joy = { x: 0, y: 0 }
    this.onInteract = null

    this.camera.rotation.order = 'YXZ'

    this.setupDesktop()
    this.setupTouch()
    this.setupJoystick()
  }

  setupDesktop() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return
      this.keys.add(e.code)
    })

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
    })

    window.addEventListener('blur', () => {
      this.keys.clear()
    })

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return
      if (document.pointerLockElement !== this.canvas) {
        this.requestLock()
        return
      }
      if (this.onInteract) {
        this.onInteract(window.innerWidth / 2, window.innerHeight / 2)
      }
    })

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return
      if (document.pointerLockElement !== this.canvas) return
      this.yaw -= e.movementX * MOUSE_SENS
      this.pitch -= e.movementY * MOUSE_SENS
      this.clampPitch()
    })
  }

  setupTouch() {
    this.lookPointer = null
    this.lastX = 0
    this.lastY = 0
    this.touchStart = null

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.pointerType !== 'touch') return
      this.lookPointer = e.pointerId
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.touchStart = {
        x: e.clientX,
        y: e.clientY,
        moved: 0,
        time: performance.now()
      }
      this.canvas.setPointerCapture(e.pointerId)
    })

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.lookPointer !== e.pointerId) return
      const dx = e.clientX - this.lastX
      const dy = e.clientY - this.lastY
      this.lastX = e.clientX
      this.lastY = e.clientY

      this.yaw -= dx * TOUCH_SENS
      this.pitch -= dy * TOUCH_SENS
      this.clampPitch()

      if (this.touchStart) {
        this.touchStart.moved += Math.hypot(dx, dy)
      }
    })

    const end = (e) => {
      if (this.lookPointer !== e.pointerId) return
      this.lookPointer = null

      if (this.touchStart) {
        const dt = performance.now() - this.touchStart.time
        if (this.touchStart.moved < 12 && dt < 350 && this.onInteract) {
          this.onInteract(e.clientX, e.clientY)
        }
      }
      this.touchStart = null
    }

    this.canvas.addEventListener('pointerup', end)
    this.canvas.addEventListener('pointercancel', end)
  }

  setupJoystick() {
    const base = document.getElementById('joystick')
    const knob = document.getElementById('joystick-knob')
    if (!base || !knob) return

    const radius = 52
    let active = null

    const move = (e) => {
      const rect = base.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      let dx = e.clientX - cx
      let dy = e.clientY - cy
      const dist = Math.hypot(dx, dy)

      if (dist > radius) {
        dx = (dx / dist) * radius
        dy = (dy / dist) * radius
      }

      knob.style.transform = `translate(${dx}px, ${dy}px)`
      this.joy.x = dx / radius
      this.joy.y = -dy / radius
    }

    const reset = () => {
      active = null
      this.joy.x = 0
      this.joy.y = 0
      knob.style.transform = 'translate(0px, 0px)'
    }

    base.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      active = e.pointerId
      base.setPointerCapture(e.pointerId)
      move(e)
    })

    base.addEventListener('pointermove', (e) => {
      if (active !== e.pointerId) return
      e.preventDefault()
      move(e)
    })

    base.addEventListener('pointerup', (e) => {
      if (active === e.pointerId) reset()
    })

    base.addEventListener('pointercancel', reset)
  }

  clampPitch() {
    const limit = Math.PI / 2 - 0.12
    this.pitch = THREE.MathUtils.clamp(this.pitch, -limit, limit)
  }

  requestLock() {
    if (this.isTouch) return
    if (this.canvas.requestPointerLock) this.canvas.requestPointerLock()
  }

  exitLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }

  setEnabled(value) {
    this.enabled = value
    if (!value) {
      this.keys.clear()
      this.joy.x = 0
      this.joy.y = 0
      this.velocity.set(0, 0, 0)
    }
  }

  update(dt) {
    if (!this.enabled) return

    let forward = 0
    let strafe = 0

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1

    forward += this.joy.y
    strafe += this.joy.x

    const length = Math.hypot(forward, strafe)
    if (length > 1) {
      forward /= length
      strafe /= length
    }

    const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    const speed = running ? RUN_SPEED : WALK_SPEED
    const sinY = Math.sin(this.yaw)
    const cosY = Math.cos(this.yaw)

    const targetX = (-sinY * forward + cosY * strafe) * speed
    const targetZ = (-cosY * forward - sinY * strafe) * speed

    const blend = 1 - Math.exp(-dt * 12)
    this.velocity.x += (targetX - this.velocity.x) * blend
    this.velocity.z += (targetZ - this.velocity.z) * blend

    this.camera.position.x += this.velocity.x * dt
    this.camera.position.z += this.velocity.z * dt
    this.camera.position.x = THREE.MathUtils.clamp(
      this.camera.position.x,
      -BOUND_X,
      BOUND_X
    )
    this.camera.position.y = EYE_HEIGHT

    this.camera.rotation.y = this.yaw
    this.camera.rotation.x = this.pitch
  }

  get position() {
    return this.camera.position
  }
}
