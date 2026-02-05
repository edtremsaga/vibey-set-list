// YouTube oEmbed API (free, no API key) - same approach as Music Looper
import { STRING_LIMITS, TIME_LIMITS } from './constants.js'

export const fetchVideoMetadata = async (videoId) => {
  try {
    if (!videoId || typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return null
    }
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), TIME_LIMITS.API_TIMEOUT)
    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timeoutId)
    if (!response.ok) return null
    const contentType = response.headers.get('content-type')
    if (!contentType?.includes('application/json')) return null
    const data = await response.json()
    if (!data || typeof data !== 'object') return null
    const title = typeof data.title === 'string' && data.title.length > 0 && data.title.length <= STRING_LIMITS.TITLE
      ? data.title.substring(0, STRING_LIMITS.TITLE)
      : ''
    const author = typeof data.author_name === 'string' && data.author_name.length > 0 && data.author_name.length <= STRING_LIMITS.AUTHOR
      ? data.author_name.substring(0, STRING_LIMITS.AUTHOR)
      : ''
    let thumbnail = ''
    if (typeof data.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://') && data.thumbnail_url.length <= STRING_LIMITS.THUMBNAIL) {
      thumbnail = data.thumbnail_url.substring(0, STRING_LIMITS.THUMBNAIL)
    }
    return { title, author, thumbnail }
  } catch (e) {
    if (e.name !== 'AbortError') console.warn('Failed to fetch video metadata:', e)
    return null
  }
}
