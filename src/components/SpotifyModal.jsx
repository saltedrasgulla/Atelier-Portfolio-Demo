import { useState, useRef, useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

/* Playlist (2026-12-31, Vibhu's brief): each track plays Apple's official 30-second .m4a preview,
   found by `itunesQuery` through the iTunes Search API, so there are no song files of our own
   (the old /music/*.mp3 paths never existed, so nothing played before).
   - photo:         your own picture for the big cover on the right; drop it in public/images/playlist/.
                    Until that file exists, `fallbackPhoto` shows. Since 2026-12-31 all four are Vibhu's
                    photos (from public/music modal pics/, cropped square to 480 px WebP): Daydream =
                    evening sky, Sunroof = his selfie in the car, Teenage Dream = late-evening walk,
                    No Sleep = the hostel lit up at night.
   - caption:       optional line under the artist, e.g. "Hostel balcony · 1:40 AM".
   - itunesQuery:   what to search; the original by the lead artist is picked (no remixes). */
const PLAYLIST_TRACKS = [
  {
    id: 'daydream',
    title: 'Daydream',
    artist: 'Johnny Orlando',
    itunesQuery: 'Daydream Johnny Orlando',
    photo: '/images/playlist/track-1.webp',
    fallbackPhoto: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=400&auto=format&fit=crop&q=80',
    caption: '',
  },
  {
    id: 'sunroof',
    title: 'Sunroof',
    artist: 'Nicky Youre, dazy',
    itunesQuery: 'Sunroof Nicky Youre dazy',
    photo: '/images/playlist/track-2.webp',
    fallbackPhoto: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=400&auto=format&fit=crop&q=80',
    caption: '',
  },
  {
    id: 'teenage-dream',
    title: 'Teenage Dream',
    artist: 'Stephen Dawes',
    itunesQuery: 'Teenage Dream Stephen Dawes',
    photo: '/images/playlist/track-3.webp',
    fallbackPhoto: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80',
    caption: '',
  },
  {
    id: 'no-sleep',
    title: 'No Sleep (feat. Bonn)',
    artist: 'Martin Garrix, Bonn',
    itunesQuery: 'No Sleep Martin Garrix Bonn',
    photo: '/images/playlist/track-4.webp',
    fallbackPhoto: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&auto=format&fit=crop&q=80',
    caption: '',
  },
]

const PREVIEW_LENGTH = '0:30' // shown until the preview's own length is known

/* ---- iTunes previews: one lookup per track per visit, cached. Only the song query is sent. ---- */
const SEARCH_URL = 'https://itunes.apple.com/search?media=music&entity=song&limit=10&term='
const previewUrls = {} // track id → preview URL once found (read synchronously in click handlers)
const lookups = new Map() // track id → Promise<string | null>
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// The original by the lead artist: exact title first, then one that starts with it
function pickPreview(results, track) {
  const title = norm(track.title)
  const lead = norm(track.artist.split(',')[0])
  const playable = results.filter((r) => r.previewUrl)
  const byArtist = playable.filter((r) => norm(r.artistName ?? '').includes(lead))
  const pool = byArtist.length ? byArtist : playable
  const hit =
    pool.find((r) => norm(r.trackName ?? '') === title) ??
    pool.find((r) => norm(r.trackName ?? '').startsWith(title)) ??
    pool[0]
  return hit?.previewUrl ?? null
}

function lookupPreview(track) {
  if (previewUrls[track.id]) return Promise.resolve(previewUrls[track.id])
  if (!lookups.has(track.id)) {
    const promise = fetch(SEARCH_URL + encodeURIComponent(track.itunesQuery))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`iTunes search ${r.status}`))))
      .then((data) => {
        const url = pickPreview(data.results ?? [], track)
        if (url) previewUrls[track.id] = url
        return url
      })
      .catch((err) => {
        console.warn(`SpotifyModal: no preview for "${track.title}"`, err)
        lookups.delete(track.id) // try again next time (offline / poor network)
        return null
      })
    lookups.set(track.id, promise)
  }
  return lookups.get(track.id)
}

// Photo files that turned out not to exist (so the fallback shows without asking again)
const missingPhotos = new Set()

// Your own photo for the big cover, or the fallback until that file exists
function CoverPhoto({ track, style }) {
  const [failed, setFailed] = useState(() => !track.photo || missingPhotos.has(track.photo))
  return (
    <img
      src={failed ? track.fallbackPhoto : track.photo}
      alt={track.title}
      onError={() => {
        if (failed) return
        missingPhotos.add(track.photo)
        setFailed(true)
      }}
      style={style}
    />
  )
}

// Look (2026-12-31, Vibhu: "same as the achievements panel"): hand-lettered Amatic SC titles + Dosis text,
// pastel green instead of Spotify's loud #1db954, a square-cornered Spotify button (boxes keep their rounded corners)
const GREEN = '#cce6b3'
const GREEN_INK = '#1f2a14' // text on a green fill
const TITLE_FONT = '"Amatic SC", cursive, sans-serif'
const BODY_FONT = "'Dosis', system-ui, sans-serif"

export default function SpotifyModal({ isOpen, onClose }) {
  // Default to the first track (index 0) selected, but paused
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [unavailableId, setUnavailableId] = useState(null) // track whose preview couldn't load
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const audioRef = useRef(null)
  const controlsRef = useRef(null) // { start(index, play) }, set up with the audio element
  const musicMuted = useElectricalStore((s) => s.musicMuted)

  const currentTrack = PLAYLIST_TRACKS[currentIndex]

  // One audio element for the page's lifetime: closing the modal keeps the music going, as before
  useEffect(() => {
    const audio = new Audio()
    audio.volume = 0.6
    audio.preload = 'metadata'
    audioRef.current = audio
    const store = useElectricalStore.getState()
    let wantedId = null // the track the latest click asked for (lookups are async)
    let index = 0
    let quietTimer = null

    // Show track `i`; `play` = start it too (else only cue it up)
    const start = (i, play) => {
      const track = PLAYLIST_TRACKS[i]
      index = i
      wantedId = track.id
      setCurrentIndex(i)
      setCurrentTime(0)
      setDuration(0)
      setUnavailableId(null)
      const go = (url) => {
        if (wantedId !== track.id) return // another track was picked meanwhile
        setIsLoading(false)
        if (!url) {
          if (play) setUnavailableId(track.id)
          return
        }
        if (audio.src !== url) audio.src = url
        if (play) audio.play().catch(() => setIsPlaying(false))
      }
      if (previewUrls[track.id]) go(previewUrls[track.id])
      else {
        audio.pause()
        if (play) setIsLoading(true)
        lookupPreview(track).then(go)
      }
    }
    controlsRef.current = { start }

    const onTime = () => setCurrentTime(audio.currentTime)
    const onMeta = () => setDuration(audio.duration || 0)
    const onPlay = () => {
      clearTimeout(quietTimer)
      setIsPlaying(true)
      store.setPlaylistPlaying(true) // the room song pauses meanwhile (RoomBGM)
    }
    const onPause = () => {
      setIsPlaying(false)
      // Short grace, so the room song doesn't blip back in between two tracks
      clearTimeout(quietTimer)
      quietTimer = setTimeout(() => {
        if (audio.paused) useElectricalStore.getState().setPlaylistPlaying(false)
      }, 600)
    }
    const onEnded = () => start((index + 1) % PLAYLIST_TRACKS.length, true)

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)

    return () => {
      audio.pause()
      clearTimeout(quietTimer)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      useElectricalStore.getState().setPlaylistPlaying(false)
      controlsRef.current = null
    }
  }, [])

  // Opening the modal looks up all 4 previews (so a click can start at once) and cues the
  // first one so its length shows
  useEffect(() => {
    if (!isOpen) return
    PLAYLIST_TRACKS.forEach(lookupPreview)
    const audio = audioRef.current
    lookupPreview(PLAYLIST_TRACKS[0]).then((url) => {
      if (url && audio && !audio.src) audio.src = url
    })
  }, [isOpen])

  // Muting the room (speaker keycap / M) pauses the playlist too
  useEffect(() => {
    if (musicMuted) audioRef.current?.pause()
  }, [musicMuted])

  // Format seconds into M:SS
  const formatTime = (time) => {
    if (!time || isNaN(time)) return "0:00"
    const minutes = Math.floor(time / 60)
    const seconds = Math.floor(time % 60)
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`
  }

  // Click on a song row in the left list
  const handleSelectSong = (index) => {
    if (index === currentIndex) togglePlayPause()
    else controlsRef.current?.start(index, true)
  }

  // Toggle Play/Pause on the right panel
  const togglePlayPause = () => {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    const url = previewUrls[currentTrack.id]
    if (url && audio.src === url) audio.play().catch(() => setIsPlaying(false))
    else controlsRef.current?.start(currentIndex, true)
  }

  // Move to previous song in the 4 tracks (keeps playing if it was)
  const handlePrev = () => {
    controlsRef.current?.start((currentIndex - 1 + PLAYLIST_TRACKS.length) % PLAYLIST_TRACKS.length, isPlaying)
  }

  // Move to next song in the 4 tracks
  const handleNext = () => {
    controlsRef.current?.start((currentIndex + 1) % PLAYLIST_TRACKS.length, isPlaying)
  }

  // Scrub progress bar
  const handleSeek = (e) => {
    const newTime = parseFloat(e.target.value)
    setCurrentTime(newTime)
    if (audioRef.current) {
      audioRef.current.currentTime = newTime
    }
  }

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
      background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(5px)',
      display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
    }} onClick={onClose}>
      
      <div style={{
        // 740 px (was 820, Vibhu 2026-12-31): the song tiles on the left (flex: 1) take the cut, ~380 → 300 px
        position: 'relative', width: '740px', maxWidth: '92vw', minHeight: '480px',
        background: '#121212', border: '1px solid rgba(255, 255, 255, 0.12)', 
        borderRadius: '16px', padding: '36px 40px', color: '#ffffff', 
        boxShadow: '0 24px 48px rgba(0,0,0,0.6)',
        fontFamily: BODY_FONT, fontWeight: 500,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between'
      }} onClick={(e) => e.stopPropagation()}>

        {/* Plain × like the achievements panel (2026-12-31, Vibhu; was a red circle with ✕) */}
        <button onClick={onClose} aria-label="Close" style={{
          position: 'absolute', top: '14px', right: '16px', width: '32px', height: '32px',
          background: 'transparent', border: 'none', color: 'rgba(242, 238, 232, 0.7)',
          fontSize: '24px', lineHeight: 1, cursor: 'pointer',
        }}>×</button>

        {/* Top Heading */}
        <h2 style={{ 
          marginTop: 0, marginBottom: '20px', fontSize: '44px', fontWeight: '700', 
          fontFamily: TITLE_FONT, letterSpacing: '2px', color: GREEN
        }}>
          Playlist: Late Night Coding
        </h2>
        
        {/* Main 2-Column Content Area */}
        <div style={{ display: 'flex', gap: '40px', alignItems: 'stretch', flexGrow: 1 }}>
          
          {/* LEFT COLUMN: 4 Song Tracks + Profile Button */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            
            {/* 4 Track Rectangles */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {PLAYLIST_TRACKS.map((song, idx) => {
                const isSelected = currentIndex === idx
                return (
                  <div 
                    key={song.id} 
                    onClick={() => handleSelectSong(idx)}
                    style={{ 
                      display: 'flex', alignItems: 'center', padding: '10px 14px', 
                      borderRadius: '8px', cursor: 'pointer', transition: 'background 0.2s',
                      background: isSelected ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)',
                      border: isSelected ? '1px solid rgba(204, 230, 179, 0.45)' : '1px solid transparent'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.12)'}
                    onMouseOut={(e) => e.currentTarget.style.background = isSelected ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)'}
                  >
                    {/* Track Number */}
                    <div style={{ width: '24px', color: isSelected ? GREEN : '#b3b3b3', fontSize: '16px', fontWeight: 700 }}>
                      {idx + 1}
                    </div>

                    {/* (The small round cover here was removed 2026-12-31, Vibhu: the big cover on the right shows it) */}

                    {/* Song Title & Artist Centered */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexGrow: 1, textAlign: 'center', paddingRight: '24px' /* = the number's width, so it's centred */ }}>
                      <span style={{ fontFamily: TITLE_FONT, color: isSelected ? GREEN : '#ffffff', fontWeight: 700, fontSize: '25px', letterSpacing: '0.5px', lineHeight: 1.1 }}>
                        {song.title}
                      </span>
                      <span style={{ color: '#b3b3b3', fontSize: '14px' }}>
                        {song.artist}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Bottom-Left Spotify Profile Button */}
            <a 
              href="https://open.spotify.com/user/31zwripg27kw3bsdm5gsrjcm435e?si=fca3ae31e5414099" 
              target="_blank" 
              rel="noopener noreferrer"
              style={{
                alignSelf: 'flex-start',
                background: GREEN, color: GREEN_INK, padding: '11px 22px', borderRadius: 0, // rectangle (was a pill)
                textDecoration: 'none', fontWeight: 700, fontSize: '15px', letterSpacing: '0.5px', marginTop: '20px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
              }}
            >
              Open Spotify Profile ↗
            </a>
          </div>

          {/* RIGHT COLUMN: Zoomed Square Cover, Amatic SC Title, & Player Controls */}
          <div style={{ 
            width: '285px', display: 'flex', flexDirection: 'column', // was 320: the song tiles got the 35 px (2026-12-31)
            justifyContent: 'space-between', alignItems: 'center',
            background: 'rgba(0, 0, 0, 0.35)', padding: '20px', borderRadius: '12px'
          }}>
            
            {/* Square cover: your own photo (PLAYLIST_TRACKS.photo), or the fallback until it exists */}
            <CoverPhoto
              key={currentTrack.id}
              track={currentTrack}
              style={{ 
                width: '210px', height: '210px', objectFit: 'cover', 
                borderRadius: '6px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                filter: 'saturate(0.9) contrast(1.06)', // light film look, keeps the photos' own mood
              }}
            />

            {/* Song Name in Amatic SC & Artist in Normal Font */}
            <div style={{ width: '100%', textAlign: 'left', marginTop: '14px', marginBottom: '10px', paddingLeft: '8px' }}>
              <div style={{ 
                fontFamily: TITLE_FONT, 
                fontSize: '34px', fontWeight: '700', color: '#ffffff', 
                letterSpacing: '1px', lineHeight: '1.1' 
              }}>
                {currentTrack.title}
              </div>
              <div style={{ fontSize: '15px', color: '#b3b3b3', marginTop: '4px', fontWeight: 500 }}>
                {currentTrack.artist}
              </div>
              {/* Optional memory caption (PLAYLIST_TRACKS.caption), or a note if the preview can't load */}
              {unavailableId === currentTrack.id ? (
                <div style={{ fontSize: '13px', color: 'rgba(242, 184, 181, 0.85)', marginTop: '4px' }}>
                  Preview couldn't load. Check your connection.
                </div>
              ) : (
                currentTrack.caption && (
                  <div style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.5)', marginTop: '4px', fontStyle: 'italic' }}>
                    {currentTrack.caption}
                  </div>
                )
              )}
            </div>

            {/* Bottom Player Control Bar */}
            <div style={{ width: '100%', background: '#070709', padding: '12px 14px', borderRadius: '8px' }}>
              
              {/* Prev / Play-Pause / Next Buttons */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '22px', marginBottom: '10px' }}>
                <button 
                  onClick={handlePrev}
                  title="Previous Track"
                  style={{ background: 'none', border: 'none', color: '#b3b3b3', cursor: 'pointer', fontSize: '18px', padding: 0 }}
                >
                  ⏮
                </button>

                <button 
                  onClick={togglePlayPause}
                  title={isLoading ? "Loading preview" : isPlaying ? "Pause" : "Play"}
                  style={{ 
                    width: '36px', height: '36px', borderRadius: '50%', background: '#ffffff', 
                    border: 'none', color: '#000000', cursor: 'pointer', fontSize: '16px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold'
                  }}
                >
                  {isLoading ? '…' : isPlaying ? '⏸' : '▶'}
                </button>

                <button 
                  onClick={handleNext}
                  title="Next Track"
                  style={{ background: 'none', border: 'none', color: '#b3b3b3', cursor: 'pointer', fontSize: '18px', padding: 0 }}
                >
                  ⏭
                </button>
              </div>

              {/* Scrubber / Progress Bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#b3b3b3', fontFamily: 'monospace' }}>
                <span>{formatTime(currentTime)}</span>
                <input 
                  type="range" 
                  min="0" 
                  max={duration || 100} 
                  value={currentTime} 
                  onChange={handleSeek}
                  style={{ flexGrow: 1, height: '4px', cursor: 'pointer', accentColor: '#ffffff' }}
                />
                <span>{duration ? formatTime(duration) : PREVIEW_LENGTH}</span>
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  )
}