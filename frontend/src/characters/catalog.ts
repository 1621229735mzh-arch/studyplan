export interface Portrait {
  id: string
  character: string
  costume: string
  variant: string
  json: string
  atlas: string
  runtime: '4.1' | '4.2'
  animation: string
  motion: string | null
  skin?: string
  premultipliedAlpha: boolean
  viewport?: { x: number; y: number; width: number; height: number }
}

export const characterBase = `${import.meta.env.BASE_URL}characters/browndust2/`
let catalogPromise: Promise<Portrait[]> | undefined

export function loadPortraits(): Promise<Portrait[]> {
  return catalogPromise ??= fetch(`${characterBase}catalog.json`, { cache: 'no-store' }).then(async response => {
    if (!response.ok) throw new Error('立绘目录暂不可用')
    const catalog = await response.json() as { version: number; entries: Portrait[] }
    if (catalog.version !== 3 || !Array.isArray(catalog.entries) || !catalog.entries.length) throw new Error('立绘目录为空')
    return catalog.entries
  }).catch(error => {
    catalogPromise = undefined
    throw error
  })
}

// Sample the flat portrait list so characters with several costumes get one entry per portrait.
export function randomPortrait(entries: readonly Portrait[], previousId?: string): Portrait | undefined {
  const candidates = entries.filter(entry => entry.id !== previousId)
  const pool = candidates.length ? candidates : entries
  return pool[Math.floor(Math.random() * pool.length)]
}
