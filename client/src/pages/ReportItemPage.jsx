import {
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import CampusMapView from '../components/map/CampusMapView'
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { analyzeItemWithAI, createItem, fetchLocations } from '../services/api'
import { compressImageFile } from '../utils/imageCompression'
import { buildGoogleMapsSearchUrl, hasGeoCoordinates } from '../utils/mapHelpers'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

function ReportItemPage() {
  const { user } = useAuth()
  const { pushToast } = useToast()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const initialType = searchParams.get('type') === 'found' ? 'found' : 'lost'

  const [zones, setZones] = useState(CAMPUS_ZONES)
  const [type, setType] = useState(initialType)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Electronics')
  const [color, setColor] = useState('')
  const [brand, setBrand] = useState('')
  const [tags, setTags] = useState('')
  const [building, setBuilding] = useState(CAMPUS_ZONES[0].name)
  const [locationName, setLocationName] = useState('')
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [pickedGeo, setPickedGeo] = useState(null)
  const [description, setDescription] = useState('')
  const [verificationQuestion, setVerificationQuestion] = useState('')
  const [expectedAnswerHint, setExpectedAnswerHint] = useState('')

  const [aiLoading, setAiLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState('')
  const [aiStatus, setAiStatus] = useState('')

  useEffect(() => {
    fetchLocations()
      .then((list) => {
        if (list.length > 0) {
          setZones(list)
          setBuilding(list[0].name)
          if (hasGeoCoordinates(list[0])) {
            setPickedGeo({ latitude: list[0].latitude, longitude: list[0].longitude })
          }
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview)
      }
    }
  }, [imagePreview])

  const processSelectedFile = async (file) => {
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
    setAiStatus('')
    const compressed = await compressImageFile(file)
    setImageFile(compressed)
    setImagePreview(URL.createObjectURL(compressed))
  }

  const handleImageChange = async (e) => {
    await processSelectedFile(e.target.files?.[0])
    e.target.value = ''
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setDragActive(false)
    await processSelectedFile(e.dataTransfer.files?.[0])
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    setImagePreview('')
    setAiStatus('')
  }

  const handleZoneChange = (zoneName) => {
    setBuilding(zoneName)
    const zone = zones.find((z) => z.name === zoneName)
    if (zone && hasGeoCoordinates(zone)) {
      setPickedGeo({ latitude: zone.latitude, longitude: zone.longitude })
    } else {
      setPickedGeo(null)
    }
  }

  const handleAiAnalyze = async () => {
    if (!imageFile && !description.trim()) {
      setError('Upload a photo or enter brief notes first so Gemini AI can analyze the item.')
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

      setAiStatus('Gemini AI extracted item suggestions. Review and edit any field before submitting.')
      pushToast({
        type: 'success',
        title: 'AI Suggestions Ready',
        message: 'Review the pre-filled details before publishing your report.',
      })
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Gemini AI analysis is temporarily unavailable. You can still enter details manually.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user || submitting) return

    setError('')
    setSubmitting(true)
    setUploadProgress(25)

    try {
      const zone = zones.find((z) => z.name === building)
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
      if (zone) {
        formData.append('coordX', String(zone.gridX))
        formData.append('coordY', String(zone.gridY))
      }
      if (hasGeoCoordinates(pickedGeo)) {
        formData.append('latitude', String(pickedGeo.latitude))
        formData.append('longitude', String(pickedGeo.longitude))
      }
      if (imageFile) {
        formData.append('image', imageFile)
      }

      setUploadProgress(65)
      const result = await createItem(formData)
      setUploadProgress(100)
      pushToast({
        type: 'success',
        title: 'Report Published',
        message:
          result.initialMatches?.length > 0
            ? `Found ${result.initialMatches.length} potential AI match suggestion(s).`
            : 'Your campus report is now active.',
      })
      navigate(`/items/${result.item.id}`, {
        state: { initialMatches: result.initialMatches || [] },
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to publish report.')
      setUploadProgress(0)
    } finally {
      setSubmitting(false)
    }
  }

  const activeZone = zones.find((z) => z.name === building)
  const gmapsLink = buildGoogleMapsSearchUrl({
    latitude: pickedGeo?.latitude ?? activeZone?.latitude,
    longitude: pickedGeo?.longitude ?? activeZone?.longitude,
    query: activeZone?.googleMapsQuery || building,
  })

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Report a {type === 'lost' ? 'Lost' : 'Found'} Campus Item
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Complete the guided sections below. Optional Gemini AI assistance can suggest
          tags, category, and verification prompts from your photo or notes.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Report Type */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            1. Report Type
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setType('lost')}
              className={`rounded-xl border py-3 text-sm font-semibold transition ${
                type === 'lost'
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
              }`}
            >
              I Lost Something
            </button>
            <button
              type="button"
              onClick={() => setType('found')}
              className={`rounded-xl border py-3 text-sm font-semibold transition ${
                type === 'found'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
              }`}
            >
              I Found Something
            </button>
          </div>
        </section>

        {/* Section 2: Image Upload & Gemini AI Assistance */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            2. Item Photograph &amp; Gemini AI Analysis
          </h2>

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`mt-3 rounded-2xl border-2 border-dashed p-5 transition ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10'
                : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/60'
            }`}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:w-48">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Selected item preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center px-3 text-center text-xs text-slate-500 dark:text-slate-400">
                    <ImagePlus className="mb-2 h-7 w-7 text-indigo-600 dark:text-indigo-400" />
                    <span>Drag &amp; drop or choose photo (JPEG, PNG, WebP, GIF, max 5 MB)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <RefreshCw className="h-3.5 w-3.5" />
                    {imagePreview ? 'Replace Photo' : 'Choose Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Gemini Vision extracts object type, color, brand, and tags into editable
                  fields below. Avoid uploading sensitive student ID numbers or personal
                  contact info.
                </p>

                <button
                  type="button"
                  onClick={handleAiAnalyze}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {aiLoading ? 'Analyzing with Gemini...' : 'Analyze Photo / Notes with AI'}
                </button>

                {aiStatus && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {aiStatus}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 3: Item Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            3. Item Details
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Item Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Space Gray Laptop Sleeve or Insulated Blue Bottle"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date {type === 'lost' ? 'Lost' : 'Found'}
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Primary Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g., Navy Blue, Silver"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Brand / Model
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Apple, Hydro Flask, Casio"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description / Additional Notes *
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe visible traits, scratches, stickers, or accessories (avoid personal phone/ID numbers)..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Search Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="bottle, insulated, blue, library"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Campus Location & Geographical Pin */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              4. Campus Location
            </h2>
            {gmapsLink && (
              <a
                href={gmapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Check area on Google Maps
              </a>
            )}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Campus Building / Zone
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={building}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {zones.map((zone) => (
                    <option key={zone.shortCode || zone.name} value={zone.name}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                General Area Note
              </label>
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g., 2nd floor study lobby or front desk"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Click the geographical map below to optionally refine the general area pin.</span>
              {hasGeoCoordinates(pickedGeo) && (
                <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {pickedGeo.latitude}, {pickedGeo.longitude}
                </span>
              )}
            </div>
            <CampusMapView
              zones={zones}
              selectedZoneName={building}
              pickerMode
              pickedCoords={pickedGeo}
              onPickCoords={setPickedGeo}
              heightClass="h-56"
            />
          </div>
        </section>

        {/* Section 5: Ownership Verification (Found items) */}
        {type === 'found' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              5. Ownership Verification Question (Optional)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              The question is shown to claimants; the private expected answer hint is never
              exposed publicly and only helps you and advisory AI review claims.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Verification Question
                </label>
                <input
                  type="text"
                  value={verificationQuestion}
                  onChange={(e) => setVerificationQuestion(e.target.value)}
                  placeholder="e.g., What sticker or engraving is on the bottom?"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {verificationQuestion.trim() && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Private Expected Answer Hint
                  </label>
                  <input
                    type="text"
                    value={expectedAnswerHint}
                    onChange={(e) => setExpectedAnswerHint(e.target.value)}
                    placeholder="e.g., White astronaut sticker near the base"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {submitting ? 'Publishing & Running AI Scan...' : 'Publish Campus Report'}
        </button>
      </form>
    </div>
  )
}

export default ReportItemPage
