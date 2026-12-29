export type Shared = 'shared' | 'cancelled' | 'downloaded' | 'failed'

export async function shareFile(name: string, content: string, mime: string): Promise<Shared> {
  const file = new File([content], name, { type: mime })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      return (error as Error).name === 'AbortError' ? 'cancelled' : 'failed'
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'downloaded'
}
