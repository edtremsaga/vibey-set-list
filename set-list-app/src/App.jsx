import { useState, useEffect, useRef, useCallback } from 'react'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { extractVideoId } from './utils/helpers.js'
import { fetchVideoMetadata } from './utils/api.js'
import {
  loadSavedSongs,
  saveSavedSongs,
  addSavedSong,
  removeSavedSong,
  loadSetList,
  saveSetList,
  loadSavedSetLists,
  saveSavedSetList,
  deleteSavedSetList,
} from './utils/storage.js'
import { STRING_LIMITS } from './utils/constants.js'
import './App.css'

const YOUTUBE_SEARCH_BASE = 'https://www.youtube.com/results?search_query='

export default function App() {
  const [savedSongs, setSavedSongs] = useState([])
  const [setList, setSetList] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentSongIndex, setCurrentSongIndex] = useState(null)
  const [countdown, setCountdown] = useState(null)
  const [completionMessage, setCompletionMessage] = useState('')
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [setListName, setSetListName] = useState('')
  const [saveModalError, setSaveModalError] = useState('')
  const [savedSetLists, setSavedSetLists] = useState([])
  const [showSavedSetListsDropdown, setShowSavedSetListsDropdown] = useState(false)
  const [loadedSetListId, setLoadedSetListId] = useState(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const [playerCreated, setPlayerCreated] = useState(false)

  const playerRef = useRef(null)
  const apiReadyRef = useRef(false)
  const countdownIntervalRef = useRef(null)
  const playNextTimeoutRef = useRef(null)
  const savedListsDropdownRef = useRef(null)
  const savedListsButtonRef = useRef(null)
  const currentSongIndexRef = useRef(0)
  const setListRef = useRef([])

  // Load from storage on mount
  useEffect(() => {
    setSavedSongs(loadSavedSongs())
    setSetList(loadSetList())
    setSavedSetLists(loadSavedSetLists())
  }, [])

  // Persist set list when it changes
  useEffect(() => {
    saveSetList(setList)
  }, [setList])

  setListRef.current = setList
  currentSongIndexRef.current = currentSongIndex ?? 0

  // YouTube IFrame API
  useEffect(() => {
    if (window.YT?.Player) {
      apiReadyRef.current = true
      return
    }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
    window.onYouTubeIframeAPIReady = () => { apiReadyRef.current = true }
    return () => {
      window.onYouTubeIframeAPIReady = null
    }
  }, [])

  // Click outside to close Saved Set Lists dropdown
  useEffect(() => {
    if (!showSavedSetListsDropdown) return
    const handleClick = (e) => {
      if (
        savedListsDropdownRef.current && !savedListsDropdownRef.current.contains(e.target) &&
        savedListsButtonRef.current && !savedListsButtonRef.current.contains(e.target)
      ) {
        setShowSavedSetListsDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [showSavedSetListsDropdown])

  const handleSearch = () => {
    const q = searchQuery.trim()
    if (!q) return
    const url = YOUTUBE_SEARCH_BASE + encodeURIComponent(q)
    window.open(url, '_blank', 'noopener')
  }

  const handleAddUrl = useCallback(async () => {
    const videoId = extractVideoId(urlInput)
    setErrorMessage('')
    setSuccessMessage('')
    if (!videoId) {
      setErrorMessage('Invalid video ID. Please check the URL or Video ID.')
      return
    }
    const existing = loadSavedSongs()
    if (existing.some((s) => s.videoId === videoId)) {
      setErrorMessage('That song is already in Saved Songs.')
      return
    }
    setIsLoading(true)
    const meta = await fetchVideoMetadata(videoId)
    setIsLoading(false)
    const title = meta?.title || `Video ${videoId}`
    const author = meta?.author || ''
    const thumbnail = meta?.thumbnail || `https://img.youtube.com/vi/${videoId}/default.jpg`
    const url = urlInput.trim().startsWith('http') ? urlInput.trim().substring(0, STRING_LIMITS.URL) : `https://www.youtube.com/watch?v=${videoId}`
    const added = addSavedSong({ videoId, title, author, thumbnail, url })
    if (added) {
      setSavedSongs(added)
      setUrlInput('')
      setSuccessMessage('Song added to Saved Songs.')
    } else {
      setErrorMessage('That song is already in Saved Songs.')
    }
  }, [urlInput])

  const handleRemoveSavedSong = (videoId) => {
    setSavedSongs(removeSavedSong(videoId))
  }

  const handleRemoveFromSetList = (index) => {
    setSetList((prev) => prev.filter((_, i) => i !== index))
  }

  const onDragEnd = useCallback((result) => {
    if (!result.destination) return
    const { source, destination } = result
    if (source.droppableId === 'saved-songs' && destination.droppableId === 'set-list') {
      const song = savedSongs[source.index]
      if (!song) return
      const alreadyInSetList = setList.some((s) => s.videoId === song.videoId)
      if (alreadyInSetList) {
        setErrorMessage('That song is already in the set list.')
        return
      }
      setSetList((prev) => [...prev, { ...song, id: `${song.videoId}-${Date.now()}` }])
      setErrorMessage('')
    } else if (source.droppableId === 'set-list' && destination.droppableId === 'set-list') {
      setSetList((prev) => {
        const copy = [...prev]
        const [removed] = copy.splice(source.index, 1)
        copy.splice(destination.index, 0, removed)
        return copy
      })
    }
  }, [savedSongs, setList])

  const playNext = useCallback((nextIndex) => {
    const list = setListRef.current
    if (nextIndex >= list.length) {
      setIsPlaying(false)
      setCurrentSongIndex(null)
      currentSongIndexRef.current = 0
      setCompletionMessage('Set list complete')
      if (playerRef.current?.stopVideo) playerRef.current.stopVideo()
      return
    }
    currentSongIndexRef.current = nextIndex
    setCurrentSongIndex(nextIndex)
    const song = list[nextIndex]
    if (!song?.videoId || !playerRef.current?.loadVideoById) return
    playerRef.current.loadVideoById(song.videoId)
    playerRef.current.playVideo?.()
  }, [])

  const startCountdown = useCallback((nextIndex, onDone) => {
    let n = 5
    setCountdown(n)
    countdownIntervalRef.current = setInterval(() => {
      n -= 1
      setCountdown(n)
      if (n <= 0) {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current)
        setCountdown(null)
        onDone()
      }
    }, 1000)
  }, [])

  const handlePlaySetList = useCallback(() => {
    if (setList.length === 0) {
      setErrorMessage('Set list is empty. Add songs from the left column.')
      return
    }
    setErrorMessage('')
    setCompletionMessage('')
    if (!apiReadyRef.current) return
    if (!playerRef.current) {
      const onStateChange = (e) => {
        if (e.data === window.YT.PlayerState.ENDED) {
          const idx = currentSongIndexRef.current
          const next = idx + 1
          startCountdown(next, () => playNext(next))
        }
      }
      const onReady = (e) => {
        e.target.playVideo?.()
      }
      playerRef.current = new window.YT.Player('yt-player-setlist', {
        height: 390,
        width: 640,
        videoId: setList[0].videoId,
        events: { onStateChange, onReady },
      })
      setPlayerCreated(true)
      currentSongIndexRef.current = 0
      setCurrentSongIndex(0)
      setIsPlaying(true)
    } else {
      playNext(0)
      setIsPlaying(true)
    }
  }, [setList, startCountdown, playNext])

  const handleStopSetList = useCallback(() => {
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current)
    if (playNextTimeoutRef.current) clearTimeout(playNextTimeoutRef.current)
    setCountdown(null)
    setIsPlaying(false)
    setCurrentSongIndex(null)
    if (playerRef.current?.stopVideo) playerRef.current.stopVideo()
  }, [])

  useEffect(() => {
    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current)
      if (playNextTimeoutRef.current) clearTimeout(playNextTimeoutRef.current)
    }
  }, [])

  const handleSaveSetListClick = () => {
    if (setList.length === 0) {
      setSaveModalError('Set list is empty. Add songs first.')
      setShowSaveModal(true)
      return
    }
    setSaveModalError('')
    setSetListName(loadedSetListId ? savedSetLists.find((s) => s.id === loadedSetListId)?.name ?? '' : '')
    setShowSaveModal(true)
  }

  const handleSaveSetListConfirm = () => {
    const name = setListName.trim()
    if (!name) {
      setSaveModalError('Please enter a name.')
      return
    }
    if (name.length > STRING_LIMITS.SET_LIST_NAME) {
      setSaveModalError(`Name must be ${STRING_LIMITS.SET_LIST_NAME} characters or less.`)
      return
    }
    const existing = loadSavedSetLists()
    const sameNameOther = existing.find((s) => s.name === name && s.id !== loadedSetListId)
    if (sameNameOther) {
      setSaveModalError('A saved set list with that name already exists.')
      return
    }
    const id = loadedSetListId || `setlist-${Date.now()}`
    saveSavedSetList({ id, name, songs: setList, createdAt: Date.now() })
    setSavedSetLists(loadSavedSetLists())
    setLoadedSetListId(id)
    setShowSaveModal(false)
    setSetListName('')
    setSaveModalError('')
    setSuccessMessage(`Set list "${name}" saved successfully.`)
  }

  const handleLoadSavedSetList = (saved) => {
    setSetList(saved.songs || [])
    setLoadedSetListId(saved.id)
    setShowSavedSetListsDropdown(false)
  }

  const handleDeleteSavedSetList = (id) => {
    deleteSavedSetList(id)
    setSavedSetLists(loadSavedSetLists())
    if (loadedSetListId === id) setLoadedSetListId(null)
    setDeleteConfirmId(null)
  }

  return (
    <div className="setlist-app">
      <header className="setlist-header">
        <h1 className="setlist-title">Set List</h1>
        <span className="setlist-byline">by Vibey Craft</span>
        <p className="setlist-tagline">Create & play a set list from your saved songs</p>
      </header>

      {/* Search */}
      <section className="setlist-search-section">
        <label className="setlist-label">Search for a song</label>
        <div className="setlist-search-row">
          <input
            type="text"
            className="setlist-input"
            placeholder="Type song name or artist..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button type="button" className="setlist-btn setlist-btn-search" onClick={handleSearch} disabled={!searchQuery.trim()}>
            Search on YouTube
          </button>
        </div>
        <p className="setlist-hint">Search will open in a new tab. Copy the video URL and paste below.</p>
      </section>

      {/* URL input */}
      <section className="setlist-url-section">
        <label className="setlist-label">URL or Video ID of song from YouTube</label>
        <div className="setlist-url-row">
          <input
            type="text"
            className="setlist-input"
            placeholder="Paste YouTube URL or video ID"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddUrl()}
          />
          <button type="button" className="setlist-btn setlist-btn-add" onClick={handleAddUrl} disabled={isLoading}>
            {isLoading ? 'Adding…' : 'Add to Saved Songs'}
          </button>
        </div>
      </section>

      {errorMessage && <p className="setlist-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="setlist-success" role="status">{successMessage}</p>}

      {/* Action buttons */}
      <div className="setlist-actions">
        <button
          type="button"
          className="setlist-btn setlist-btn-play"
          onClick={isPlaying ? handleStopSetList : handlePlaySetList}
          disabled={setList.length === 0}
        >
          {isPlaying ? 'Stop Set List' : 'Play Set List'}
        </button>
        <button type="button" className="setlist-btn setlist-btn-save" onClick={handleSaveSetListClick} disabled={setList.length === 0}>
          Save Set List
        </button>
        <div className="setlist-saved-lists-wrap" ref={savedListsButtonRef}>
          <button
            type="button"
            className="setlist-btn setlist-btn-saved"
            onClick={() => setShowSavedSetListsDropdown((v) => !v)}
            disabled={isPlaying}
          >
            Saved Set Lists
          </button>
          {showSavedSetListsDropdown && (
            <div className="setlist-dropdown" ref={savedListsDropdownRef}>
              {savedSetLists.length === 0 ? (
                <p className="setlist-dropdown-empty">No saved set lists</p>
              ) : (
                <ul className="setlist-dropdown-list">
                  {savedSetLists.map((s) => (
                    <li key={s.id} className="setlist-dropdown-item">
                      <button type="button" className="setlist-dropdown-item-btn" onClick={() => handleLoadSavedSetList(s)}>
                        {s.name} ({s.songs?.length ?? 0} songs)
                      </button>
                      {deleteConfirmId === s.id ? (
                        <span className="setlist-dropdown-confirm">
                          Delete? <button type="button" onClick={() => handleDeleteSavedSetList(s.id)}>Yes</button>{' '}
                          <button type="button" onClick={() => setDeleteConfirmId(null)}>No</button>
                        </span>
                      ) : (
                        <button type="button" className="setlist-dropdown-delete" onClick={() => setDeleteConfirmId(s.id)} aria-label={`Delete ${s.name}`}>
                          ×
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Player area */}
      <div className="setlist-player-wrap">
        <div id="yt-player-setlist" className="setlist-player-box" style={{ display: playerCreated ? 'block' : 'none' }} />
        {!playerCreated && (
          <div className="setlist-player-placeholder">
            <span className="setlist-player-placeholder-text">YouTube player will appear when you play the set list</span>
          </div>
        )}
      </div>
      {countdown !== null && <p className="setlist-countdown">Next song in {countdown}…</p>}
      {completionMessage && <p className="setlist-complete">{completionMessage}</p>}

      {/* Two columns */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="setlist-columns">
          <div className="setlist-column">
            <h2 className="setlist-column-title">Saved Songs</h2>
            <Droppable droppableId="saved-songs">
              {(provided) => (
                <ul className="setlist-list" ref={provided.innerRef} {...provided.droppableProps}>
                  {savedSongs.map((song, index) => (
                    <Draggable key={song.id} draggableId={song.id} index={index}>
                      {(provided) => (
                        <li
                          className="setlist-list-item"
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                        >
                          {song.thumbnail && <img src={song.thumbnail} alt="" className="setlist-thumb" />}
                          <div className="setlist-item-info" title={song.title || song.videoId}>
                            <span className="setlist-item-title">{song.title || `Video ${song.videoId}`}</span>
                            {song.author && <span className="setlist-item-author">{song.author}</span>}
                          </div>
                          <button type="button" className="setlist-item-remove" onClick={() => handleRemoveSavedSong(song.videoId)} aria-label={`Remove ${song.title || song.videoId} from saved songs`} title="Remove from saved songs">
                            ×
                          </button>
                        </li>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </ul>
              )}
            </Droppable>
          </div>
          <div className="setlist-column">
            <h2 className="setlist-column-title">Set List</h2>
            <Droppable droppableId="set-list">
              {(provided) => (
                <ul className="setlist-list" ref={provided.innerRef} {...provided.droppableProps}>
                  {setList.length === 0 ? (
                    <li className="setlist-empty">Drag songs here to create your set list. Then click the play set list button.</li>
                  ) : (
                    setList.map((item, index) => (
                      <Draggable key={item.id} draggableId={item.id} index={index}>
                        {(provided) => (
                          <li
                            className={`setlist-list-item setlist-setlist-item ${currentSongIndex === index ? 'setlist-playing' : ''}`}
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                          >
                            <span className="setlist-number">{index + 1}</span>
                            {item.thumbnail && <img src={item.thumbnail} alt="" className="setlist-thumb" />}
                            <div className="setlist-item-info" title={item.title || item.videoId}>
                              <span className="setlist-item-title">{item.title || `Video ${item.videoId}`}</span>
                              {item.author && <span className="setlist-item-author">{item.author}</span>}
                            </div>
                            <button type="button" className="setlist-item-remove" onClick={() => handleRemoveFromSetList(index)} aria-label="Remove from set list" title="Remove from set list">
                              ×
                            </button>
                          </li>
                        )}
                      </Draggable>
                    ))
                  )}
                  {provided.placeholder}
                </ul>
              )}
            </Droppable>
          </div>
        </div>
      </DragDropContext>

      {/* Save modal */}
      {showSaveModal && (
        <div className="setlist-modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="setlist-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="setlist-modal-title">Save Set List</h3>
            <input
              type="text"
              className="setlist-input"
              placeholder="Set list name"
              value={setListName}
              onChange={(e) => setSetListName(e.target.value)}
              maxLength={STRING_LIMITS.SET_LIST_NAME}
            />
            {saveModalError && <p className="setlist-error">{saveModalError}</p>}
            <div className="setlist-modal-actions">
              <button type="button" className="setlist-btn" onClick={() => { setShowSaveModal(false); setSaveModalError(''); setSetListName(''); }}>
                Cancel
              </button>
              <button type="button" className="setlist-btn setlist-btn-play" onClick={handleSaveSetListConfirm}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
