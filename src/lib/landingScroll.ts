import { useEffect, useState, type RefObject } from 'react'

export const story = [
  ['write', 'Write'], ['design', 'Design'], ['review', 'Review'], ['tailor', 'Tailor'],
  ['save', 'Save'], ['prepare', 'Prepare'], ['remember', 'Remember'],
] as const

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const smoothstep = (value: number) => value * value * (3 - 2 * value)

// Adapted from Reactive Resume's homepage/scroll.ts (MIT). Only coarse changes
// reach React. Sticky scenes animate directly from CSS variables.
export function useLandingScroll(root: RefObject<HTMLElement | null>, reduced: boolean) {
  const [current, setCurrent] = useState('')
  const [design, setDesign] = useState(0)
  const [prepare, setPrepare] = useState(0)

  useEffect(() => {
    const container = root.current
    if (!container) return
    const scenes = [...container.querySelectorAll<HTMLElement>('[data-scene]')]
    const hero = scenes[0]
    const desk = container.querySelector<HTMLElement>('.ws-footer-desk')
    const timer = window.setTimeout(() => hero?.style.setProperty('--ld', '1'), reduced ? 0 : 120)
    let previousScene = ''
    let previousDesign = -1
    let previousPrepare = -1
    let frame = 0
    let pointerFrame = 0
    const update = () => {
      frame = 0
      const height = window.innerHeight
      // Read every rect before updating any styles.
      const bounds = scenes.map((scene) => scene.getBoundingClientRect())
      const deskBounds = desk?.getBoundingClientRect()
      let active = ''
      let activeProgress = 0
      let night = 0
      scenes.forEach((scene, index) => {
        const { top, bottom, height: size } = bounds[index]
        const progress = clamp(scene.hasAttribute('data-pin') ? -top / Math.max(1, size - height) : (height - top) / Math.max(1, Math.min(size, height)))
        const value = reduced ? '1' : progress.toFixed(4)
        if (scene.style.getPropertyValue('--p') !== value) scene.style.setProperty('--p', value)
        if (top <= height * .3 && bottom > height * .3) { active = scene.id; activeProgress = progress }
        if (scene.id === 'design') {
          const step = reduced ? 0 : [.15, .31, .47, .63].filter((threshold) => progress >= threshold).length
          scene.toggleAttribute('data-wall', !reduced && progress >= .84)
          if (previousDesign !== step) { previousDesign = step; setDesign(step) }
        }
        if (scene.id === 'prepare') {
          const step = reduced ? 0 : [.19, .36, .53, .70, .84].filter((threshold) => progress >= threshold).length
          if (previousPrepare !== step) { previousPrepare = step; setPrepare(step) }
        }
        if (scene.id === 'save') {
          night = reduced ? Number(active === 'save') : smoothstep(clamp((progress - .02) / .22)) * (1 - smoothstep(clamp((progress - .72) / .28)))
          scene.style.setProperty('--nt', String(reduced ? 1 : night))
        }
      })
      if (previousScene !== active) { previousScene = active; setCurrent(active) }
      container.style.setProperty('--sp', String(reduced ? 1 : activeProgress))
      container.style.setProperty('--nt', String(night))
      container.style.setProperty('--scrolled', window.scrollY > 24 ? '1' : '0')
      if (deskBounds) desk?.style.setProperty('--dp', String(reduced ? 1 : clamp((height - deskBounds.top) / Math.max(1, deskBounds.height))))
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    let pointer: PointerEvent
    function movePointer(event: PointerEvent) {
      if (reduced || event.pointerType !== 'mouse') return
      pointer = event
      if (pointerFrame) return
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0
        container?.style.setProperty('--lx', `${pointer.clientX}px`)
        container?.style.setProperty('--ly', `${pointer.clientY}px`)
        if (previousScene !== 'top') return
        hero?.style.setProperty('--mx', String(pointer.clientX / innerWidth * 2 - 1))
        hero?.style.setProperty('--my', String(pointer.clientY / innerHeight * 2 - 1))
      })
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(container)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('pointermove', movePointer, { passive: true })
    update()
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      cancelAnimationFrame(pointerFrame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('pointermove', movePointer)
    }
  }, [root, reduced])

  return { current, design, prepare }
}
