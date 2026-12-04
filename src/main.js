import * as THREE from 'three'
import './style.css'
import { Museum } from './museum.js'
import { Player } from './controls.js'
import { exhibits } from './content.js'

const canvas = document.getElementById('scene')
const isTouch = window.matchMedia('(pointer: coarse)').matches

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.75 : 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.15

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x0a0a0f)
scene.fog = new THREE.Fog(0x0a0a0f, 14, 46)

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  120
)
camera.position.set(0, 1.7, 0)

const museum = new Museum(scene, renderer)
const player = new Player(camera, canvas)

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

const intro = document.getElementById('intro')
const enterBtn = document.getElementById('enter')
const hud = document.getElementById('hud')
const hint = document.getElementById('hint')
const resume = document.getElementById('resume')
const helpBtn = document.getElementById('help')
const joystick = document.getElementById('joystick')
const modal = document.getElementById('modal')
const modalKind = document.getElementById('modal-kind')
const modalTitle = document.getElementById('modal-title')
const modalMeta = document.getElementById('modal-meta')
const modalDesc = document.getElementById('modal-desc')
const modalClose = document.getElementById('modal-close')
const modalBackdrop = modal.querySelector('.modal-backdrop')

let started = false
let modalOpen = false
let hintTimer = null

function showHint(duration = 6500) {
  hint.classList.remove('fade')
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => hint.classList.add('fade'), duration)
}

function start() {
  if (started) return
  started = true
  intro.classList.add('hidden')
  hud.classList.remove('hidden')

  if (isTouch) joystick.classList.remove('hidden')

  player.setEnabled(true)
  if (!isTouch) {
    resume.classList.remove('hidden')
    player.requestLock()
  }

  showHint()
}

function openModal(index) {
  const item = exhibits[index]
  if (!item) return

  modalOpen = true
  player.setEnabled(false)
  player.exitLock()

  modalKind.textContent = item.kind
  modalTitle.textContent = item.title
  modalMeta.textContent = item.meta
  modalDesc.textContent = item.description
  modal.classList.remove('hidden')
  resume.classList.add('hidden')
}

function closeModal() {
  if (!modalOpen) return
  modalOpen = false
  modal.classList.add('hidden')
  player.setEnabled(true)

  if (!isTouch) {
    resume.classList.remove('hidden')
    player.requestLock()
  }
}

function interact(clientX, clientY) {
  if (modalOpen) return

  pointer.x = (clientX / window.innerWidth) * 2 - 1
  pointer.y = -(clientY / window.innerHeight) * 2 + 1

  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObjects(museum.interactables, false)

  if (hits.length > 0) {
    openModal(hits[0].object.userData.index)
  }
}

player.onInteract = interact

enterBtn.addEventListener('click', start)
helpBtn.addEventListener('click', () => showHint(5000))
modalClose.addEventListener('click', closeModal)
modalBackdrop.addEventListener('click', closeModal)

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && modalOpen) closeModal()
})

document.addEventListener('pointerlockchange', () => {
  if (!started || isTouch) return
  const locked = document.pointerLockElement === canvas
  if (locked) {
    resume.classList.add('hidden')
  } else if (!modalOpen) {
    resume.classList.remove('hidden')
  }
})

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.75 : 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
})

const clock = new THREE.Clock()

function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)

  player.update(dt)
  museum.update(camera.position.z)
  renderer.render(scene, camera)
}

animate()
