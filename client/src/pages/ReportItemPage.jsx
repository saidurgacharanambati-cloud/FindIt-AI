import { ImagePlus, Loader2, MapPin, Sparkles, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ConfigNotice from '../components/ConfigNotice'
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { useAuth } from '../context/useAuth'
import { analyzeItemWithAI, createItem } from '../services/api'
import { compressImageFile } from '../utils/imageCompression'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

function ReportItemPage() {
  const { user, supabaseReady } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const initialType = searchParams.get('type') === 'found' ? 'found' : 'lost'

  const [type, setType] = useState(initialType)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Electronics')
  const [color, setColor] = useState('')
  const [brand, setBrand] = useState('')
  const [tags, setTags] = useState('')
  const [building, setBuilding] = useState(CAMPUS_ZONES[0].name)
  const [coordinates, setCoordinates] = useState({
    x: CAMPUS_ZONES[0].gridX,
    y: CAMPUS_ZONES[0].gridY,
  })
  const [locationName, setLocationName] = useState('')
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [description, setDescription] = useState('')
  const [verificationQuestion, setVerificationQuestion] = useState('')
  const [expectedAnswerHint, setExpectedAnswerHint] = useState('')

  const [aiLoading, setAiLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [aiStatus, setAiStatus] = useState('')

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview)
      }
    }
  }, [imagePreview])

  const handleZoneChange = (zoneName) => {
    setBuilding(zoneName)
    const zone = CAMPUS_ZONES.find((z) => z.name === zoneName)
    if (zone) {
      setCoordinates({ x: zone.gridX, y: zone.gridY })
    }
  }

  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100))
    setCoordinates({
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
    })
  }

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Please upload a JPEG, PNG, WebP, or GIF image.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 5 MB or smaller.')
      return
    }

    setError('')
    const compressed = await compressImageFile(file)
    setImageFile(compressed)
    setImagePreview(URL.createObjectURL(compressed))
    setAiStatus('')
  }

  const handleAiAnalyze = async () => {
    if (!imageFile && !description.trim()) {
      setError('Upload an image or enter brief notes first so Gemini AI can analyze the item.')
      return
    }

    setError('')
    setAiStatus('')
    setAiLoading(true)

    try {
      const formData = new FormData()
      if (imageFile) formData.append('image', imageFile)
      if (description.trim()) formData.append('notes', description.trim())

      const analysis = await analyzeItemWithAI(formData)
      if (analysis.title) setTitle(analysis.title)
      if (analysis.category) setCategory(analysis.category)
      if (analysis.color) setColor(analysis.color)
      if (analysis.brand && analysis.brand !== 'Unknown') setBrand(analysis.brand)
      if (analysis.suggestedTags?.length) setTags(analysis.suggestedTags.join(', '))
      if (analysis.description) setDescription(analysis.description)
      if (analysis.verificationQuestion && type === 'found') {
        setVerificationQuestion(analysis.verificationQuestion)
      }

      setAiStatus('Gemini AI extracted item attributes and suggested tags.')
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Gemini AI analysis failed. Ensure GEMINI_API_KEY and Supabase Auth are configured.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user) {
      setError('Please sign in first to submit a report.')
      return
    }

    setError('')
    setSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('type', type)
      formData.append('title', title)
      formData.append('category', category)
      formData.append('color', color)
      formData.append('brand', brand)
      formData.append('tags', tags)
      formData.append('building', building)
      formData.append('locationName', locationName)
      formData.append('eventDate', eventDate)
      formData.append('description', description)
      if (verificationQuestion.trim()) {
        formData.append('verificationQuestion', verificationQuestion.trim())
      }
      if (expectedAnswerHint.trim()) {
        formData.append('expectedAnswerHint', expectedAnswerHint.trim())
      }
      if (coordinates) {
        formData.append('coordX', String(coordinates.x))
        formData.append('coordY', String(coordinates.y))
      }
      if (imageFile) {
        formData.append('image', imageFile)
      }

      const result = await createItem(formData)
      navigate(`/items/${result.item.id}`, {
        state: { initialMatches: result.initialMatches || [] },
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to publish report.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-white sm:text-3xl">
        Report a {type === 'lost' ? 'Lost' : 'Found'} Item
      </h1>
      <p className="mt-1 text-sm text-slate-400">
        Upload a photo or write quick notes—Gemini AI can auto-fill the details.
      </p>

      {!user && (
        <div className="mt-5">
          <ConfigNotice
            title={supabaseReady ? 'Sign In Required' : 'Supabase Auth Setup Needed'}
            message={
              supabaseReady
                ? 'Please sign in before publishing a lost or found report.'
                : 'Configure Supabase keys in client/.env and server/.env to enable authenticated submissions.'
            }
          />
          {supabaseReady && (
            <Link
              to="/auth"
              className="mt-3 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Go to Sign In
            </Link>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8"
      >
        {/* Type Toggle */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setType('lost')}
            className={`rounded-xl border py-3 text-sm font-semibold transition ${
              type === 'lost'
                ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            I Lost Something
          </button>
          <button
            type="button"
            onClick={() => setType('found')}
            className={`rounded-xl border py-3 text-sm font-semibold transition ${
              type === 'found'
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            I Found Something
          </button>
        </div>

        {/* Image Upload & AI Autofill */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <label className="flex h-36 w-full shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-700 bg-slate-900/60 text-center transition hover:border-indigo-500 sm:w-44">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="px-3 text-xs text-slate-400">
                  <ImagePlus className="mx-auto mb-2 h-6 w-6 text-indigo-400" />
                  Click to upload photo (auto-compressed, max 5 MB)
                </div>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>

            <div className="flex-1 space-y-2">
              <h2 className="text-sm font-semibold text-white">
                Gemini AI Smart Auto-Fill
              </h2>
              <p className="text-xs leading-relaxed text-slate-400">
                Let Gemini Vision inspect the photo or your brief notes to
                generate the title, category, color, tags, and description.
              </p>
              <button
                type="button"
                onClick={handleAiAnalyze}
                disabled={aiLoading || !user}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {aiLoading ? 'Analyzing with Gemini...' : 'Auto-Fill with Gemini AI'}
              </button>
              {aiStatus && (
                <p className="text-xs text-emerald-400">{aiStatus}</p>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Item Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Item Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Space Gray MacBook Air 13-inch"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Date {type === 'lost' ? 'Lost' : 'Found'}
            </label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Primary Color
            </label>
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="e.g., Black, Navy Blue"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Brand / Model
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., Apple, Hydro Flask, Casio"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Campus Building / Zone
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <select
                value={building}
                onChange={(e) => handleZoneChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {CAMPUS_ZONES.map((zone) => (
                  <option key={zone.name} value={zone.name}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Exact Spot
            </label>
            <input
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g., 2nd floor silent study desk"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Interactive Custom Campus Pin Picker */}
          <div className="sm:col-span-2 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Click map to adjust exact campus pin (or select zone)</span>
              <span className="font-mono text-[11px] text-indigo-300">
                X: {coordinates.x}% • Y: {coordinates.y}%
              </span>
            </div>

            <div
              onClick={handleMapClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') handleZoneChange(building)
              }}
              className="relative mt-2.5 h-36 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
              style={{
                backgroundImage: 'radial-gradient(rgba(99,102,241,0.22) 1px, transparent 1px)',
                backgroundSize: '18px 18px',
              }}
            >
              {CAMPUS_ZONES.map((zone) => (
                <span
                  key={zone.shortCode}
                  style={{ left: `${zone.gridX}%`, top: `${zone.gridY}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400"
                >
                  {zone.shortCode}
                </span>
              ))}
              <span
                style={{ left: `${coordinates.x}%`, top: `${coordinates.y}%` }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white p-1.5 shadow-lg ${
                  type === 'lost' ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {CAMPUS_ZONES.map((zone) => (
                <button
                  key={zone.name}
                  type="button"
                  onClick={() => handleZoneChange(zone.name)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    building === zone.name
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {zone.shortCode} • {zone.name}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Description *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe identifying marks, stickers, case details, or contents..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Search Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="laptop, silver, sticker, charger"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {type === 'found' && (
            <>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Ownership Verification Question (optional)
                </label>
                <input
                  type="text"
                  value={verificationQuestion}
                  onChange={(e) => setVerificationQuestion(e.target.value)}
                  placeholder="e.g., What sticker is on the inside cover or what is the lock-screen wallpaper?"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {verificationQuestion.trim() && (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Private Expected Answer Hint (hidden from claimants)
                  </label>
                  <input
                    type="text"
                    value={expectedAnswerHint}
                    onChange={(e) => setExpectedAnswerHint(e.target.value)}
                    placeholder="e.g., Blue astronaut sticker inside left corner"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || !user}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {submitting ? 'Publishing & Scanning Matches...' : 'Publish Report'}
        </button>
      </form>
    </div>
  )
}

export default ReportItemPage
