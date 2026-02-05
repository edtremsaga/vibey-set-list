// Extract video ID from YouTube URL or return ID if already 11-char id
export const extractVideoId = (input) => {
  if (!input) return ''
  const strictIdPattern = /^[a-zA-Z0-9_-]{11}$/
  const trimmed = input.trim()
  if (strictIdPattern.test(trimmed)) return trimmed
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/.*[?&]v=([a-zA-Z0-9_-]{11})/,
  ]
  for (const pattern of patterns) {
    const match = input.match(pattern)
    if (match?.[1] && strictIdPattern.test(match[1])) return match[1]
  }
  return ''
}
