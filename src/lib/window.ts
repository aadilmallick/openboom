/** Copies the app's stylesheets into a same-origin popup or PiP window. */
export function copyStyles(target: Window): void {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const css = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n')
      const style = target.document.createElement('style')
      style.textContent = css
      target.document.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = target.document.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        target.document.head.appendChild(link)
      }
    }
  }
}

/** Dark shell + root classes so portals look like the studio. */
export function paintWindow(target: Window, options: { title: string; padding?: string }): void {
  target.document.title = options.title
  target.document.documentElement.className = document.documentElement.className
  target.document.body.className = 'bg-ink-950 text-ink-200 m-0 overflow-hidden'
  target.document.body.style.cssText = `margin:0;background:#0b0d11;color:#c7cdd9;padding:${options.padding ?? '0'}`
  copyStyles(target)
}
