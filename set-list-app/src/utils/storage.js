import { extractVideoId } from './helpers.js'
import { STRING_LIMITS } from './constants.js'

const SAVED_SONGS_KEY = 'setListSavedSongs'
const CURRENT_SET_LIST_KEY = 'setListCurrent'
const SAVED_SET_LISTS_KEY = 'savedSetLists'

function sanitizeSong(song) {
  if (!song?.videoId || typeof song.videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(song.videoId)) return null
  return {
    id: song.id || `song-${song.videoId}-${Date.now()}`,
    videoId: song.videoId,
    title: typeof song.title === 'string' ? song.title.substring(0, STRING_LIMITS.TITLE) : '',
    author: typeof song.author === 'string' ? song.author.substring(0, STRING_LIMITS.AUTHOR) : '',
    thumbnail: typeof song.thumbnail === 'string' && song.thumbnail.startsWith('https://')
      ? song.thumbnail.substring(0, STRING_LIMITS.THUMBNAIL)
      : '',
    url: typeof song.url === 'string' ? song.url.substring(0, STRING_LIMITS.URL) : `https://www.youtube.com/watch?v=${song.videoId}`,
  }
}

export function loadSavedSongs() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_SONGS_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.map(sanitizeSong).filter(Boolean)
  } catch {
    return []
  }
}

export function saveSavedSongs(songs) {
  try {
    const list = Array.isArray(songs) ? songs.map(sanitizeSong).filter(Boolean) : []
    localStorage.setItem(SAVED_SONGS_KEY, JSON.stringify(list))
    return list
  } catch {
    return loadSavedSongs()
  }
}

export function addSavedSong(song) {
  const s = sanitizeSong(song)
  if (!s) return null
  const list = loadSavedSongs()
  if (list.some((x) => x.videoId === s.videoId)) return null // duplicate
  const next = [...list, { ...s, id: `song-${s.videoId}-${Date.now()}` }]
  saveSavedSongs(next)
  return next
}

export function removeSavedSong(videoId) {
  const list = loadSavedSongs().filter((s) => s.videoId !== videoId)
  saveSavedSongs(list)
  return list
}

export function loadSetList() {
  try {
    const raw = JSON.parse(localStorage.getItem(CURRENT_SET_LIST_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.map(sanitizeSong).filter(Boolean)
  } catch {
    return []
  }
}

export function saveSetList(list) {
  try {
    const arr = Array.isArray(list) ? list.map(sanitizeSong).filter(Boolean) : []
    localStorage.setItem(CURRENT_SET_LIST_KEY, JSON.stringify(arr))
    return arr
  } catch {
    return loadSetList()
  }
}

export function loadSavedSetLists() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_SET_LISTS_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.songs))
  } catch {
    return []
  }
}

export function saveSavedSetList({ id, name, songs, createdAt }) {
  try {
    const list = loadSavedSetLists()
    const entry = {
      id: id || `setlist-${Date.now()}`,
      name: typeof name === 'string' ? name.substring(0, STRING_LIMITS.SET_LIST_NAME) : '',
      songs: Array.isArray(songs) ? songs.map(sanitizeSong).filter(Boolean) : [],
      createdAt: typeof createdAt === 'number' ? createdAt : Date.now(),
    }
    const idx = list.findIndex((x) => x.id === entry.id)
    const next = idx >= 0 ? [...list.slice(0, idx), entry, ...list.slice(idx + 1)] : [...list, entry]
    localStorage.setItem(SAVED_SET_LISTS_KEY, JSON.stringify(next))
    return next
  } catch {
    return loadSavedSetLists()
  }
}

export function deleteSavedSetList(id) {
  const list = loadSavedSetLists().filter((x) => x.id !== id)
  localStorage.setItem(SAVED_SET_LISTS_KEY, JSON.stringify(list))
  return list
}
