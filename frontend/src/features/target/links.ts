/** 与服务端一致，只接受带主机的完整网页地址。 */
export function isTargetWebUrl(value: string): boolean {
  const address = value.trim()
  if (!/^https?:\/\/[^/\\?#\s][^\\\s]*$/i.test(address)) return false
  try {
    return new URL(address).hostname.length > 0
  } catch {
    return false
  }
}
