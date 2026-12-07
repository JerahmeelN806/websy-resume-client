import { useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark' | 'system'
const systemQuery = '(prefers-color-scheme: dark)'
const themeEvent = 'websy:theme'

function readTheme(): Theme {
  const value = document.cookie.match(/(?:^|;\s*)websy-theme=(dark|light|system)(?:;|$)/)?.[1]
  return value === 'dark' || value === 'light' ? value : 'system'
}

let preference: Theme = readTheme()

function resolvedTheme() {
  if (preference !== 'system') return preference
  return matchMedia(systemQuery).matches ? 'dark' : 'light'
}

function applyTheme() {
  const root = document.documentElement
  const theme = resolvedTheme()
  if (root.dataset.websyTheme === theme) return
  root.setAttribute('data-websy-theme-switching', '')
  root.dataset.websyTheme = theme
  // Flush this frame with transitions disabled so every surface changes together.
  void window.getComputedStyle(root).color
  window.setTimeout(() => root.removeAttribute('data-websy-theme-switching'), 1)
}

function subscribe(onChange: () => void) {
  const media = matchMedia(systemQuery)
  const update = () => { applyTheme(); onChange() }
  media.addEventListener('change', update)
  window.addEventListener(themeEvent, update)
  return () => {
    media.removeEventListener('change', update)
    window.removeEventListener(themeEvent, update)
  }
}

function setTheme(theme: Theme) {
  preference = theme
  document.cookie = `websy-theme=${theme}; Max-Age=31536000; Path=/; SameSite=Lax`
  applyTheme()
  window.dispatchEvent(new Event(themeEvent))
}

export function usePublicTheme() {
  const theme = useSyncExternalStore(subscribe, () => preference)
  const resolved = useSyncExternalStore(subscribe, resolvedTheme)
  return { theme, resolved, setTheme }
}
