import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Pencil,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  User,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import GpsLocationPicker from '../components/map/GpsLocationPicker'
import ItemLocationMap from '../components/map/ItemLocationMap'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { ITEM_CATEGORIES } from '../constants/campus'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  deleteItem,
  fetchAiMatches,
  fetchItemById,
  submitClaim,
  updateItem,
  updateItemRecoveryLocation,
} from '../services/api'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasGeoCoordinates,
  hasRecoveryGeoCoordinates,
} from '../utils/mapHelpers'

function ItemDetailPage() {
  const { id } = useParams()
  const { user, isAdmin } = useAuth()
  const { pushToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [item, setItem] = useState(null)
  const [loadedId, setLoadedId] = useState(null)
  const [error, setError] = useState('')

  const [matches, setMatches] = useState(
    () => location.state?.initialMatches || [],
  )
  const [matchSource, setMatchSource] = useState('')
  const [matchError, setMatchError] = useState('')
  const [matching, setMatching] = useState(false)

  const [editing, setEditing] = useState(
    () => new URLSearchParams(location.search).get('edit') === '1',
  )
  const [editForm, setEditForm] = useState({
    title: '',
    category: 'Other',
    color: '',
    brand: '',
    locationName: '',
    locationDescription: '',
    description: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [editingRecovery, setEditingRecovery] = useState(false)
  const [savingRecovery, setSavingRecovery] = useState(false)
  const [recoveryForm, setRecoveryForm] = useState({
    recoveryLocationStatus: 'moved_to_safe_location',
    locationName: '',
    locationDescription: '',
    latitude: null,
    longitude: null,
    accuracy: null,
    capturedAt: null,
    source: 'manual',
  })

  const [verificationAnswer, setVerificationAnswer] = useState('')
  const [claimMessage, setClaimMessage] = useState('')
  const [claimSubmitting, setClaimSubmitting] = useState(false)
  const [claimSuccess, setClaimSuccess] = useState('')
  const [claimError, setClaimError] = useState('')

  useEffect(() => {
    let active = true
    fetchItemById(id)
      .then((data) => {
        if (active) {
          setItem(data)
          setEditForm({
            title: data.title || '',
            category: data.category || 'Other',
            color: data.color || '',
            brand: data.brand || '',
            locationName: data.locationName || data.building || '',
            locationDescription: data.locationDescription || '',
            description: data.description || '',
          })
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error || 'Item not found.')
      })
      .finally(() => {
        if (active) setLoadedId(id)
      })

    return () => {
      active = false
    }
  }, [id])

  const loading = loadedId !== id

  const handleRunAiMatch = async () => {
    setMatching(true)
    setMatchError('')
    try {
      const data = await fetchAiMatches(id)
      setMatches(data.matches || [])
      setMatchSource(data.source || '')
    } catch (err) {
      setMatchError(err.response?.data?.error || 'Unable to scan matches right now.')
    } finally {
      setMatching(false)
    }
  }

  const handleSubmitClaim = async (e) => {
    e.preventDefault()
    if (claimSubmitting) return
    setClaimError('')
    setClaimSuccess('')
    setClaimSubmitting(true)
    try {
      await submitClaim({
        itemId: item.id,
        verificationAnswer,
        message: claimMessage,
      })
      setClaimSuccess('Your verification request has been sent to the reporter.')
      setVerificationAnswer('')
      setClaimMessage('')
      pushToast({
        type: 'success',
        title: 'Claim Submitted',
        message: 'Track approval progress on the My Claims page.',
      })
    } catch (err) {
      setClaimError(err.response?.data?.error || 'Failed to submit claim.')
    } finally {
      setClaimSubmitting(false)
    }
  }

  const handleToggleStatus = async () => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved'
    try {
      const updated = await updateItem(item.id, { status: nextStatus })
      setItem(updated)
      pushToast({
        type: 'success',
        title: 'Listing Updated',
        message: `Status changed to ${nextStatus}.`,
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to update item status.')
    }
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    setSavingEdit(true)
    try {
      const updated = await updateItem(item.id, editForm)
      setItem(updated)
      setEditing(false)
      pushToast({
        type: 'success',
        title: 'Changes Saved',
        message: 'Item listing details updated.',
      })
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save edits.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleConfirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteItem(item.id)
      pushToast({
        type: 'success',
        title: 'Listing Deleted',
        message: 'The report and its stored images were removed.',
      })
      navigate('/my-reports', { replace: true })
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to delete item.')
      setDeleting(false)
      setConfirmDeleteOpen(false)
    }
  }

  const handleSaveRecoveryLocation = async (e) => {
    e.preventDefault()
    if (savingRecovery) return
    setSavingRecovery(true)
    try {
      const desc = [recoveryForm.locationName, recoveryForm.locationDescription]
        .filter(Boolean)
        .join(' — ')
      const res = await updateItemRecoveryLocation(item.id, {
        recoveryLocationStatus: recoveryForm.recoveryLocationStatus,
        recoveryLatitude: recoveryForm.latitude,
        recoveryLongitude: recoveryForm.longitude,
        recoveryLocationDescription: desc,
      })
      setItem(res.item)
      setEditingRecovery(false)
      pushToast({
        type: 'success',
        title: 'Recovery Location Updated',
        message: res.schemaMigrationPending
          ? 'Apply additive migration 202701020001 to persist separate recovery coordinates in Postgres.'
          : 'Authorized recovery location updated without altering original found coordinates.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.error || 'Could not update recovery location.',
      })
    } finally {
      setSavingRecovery(false)
    }
  }

  const startRecoveryEdit = () => {
    setRecoveryForm({
      recoveryLocationStatus:
        item.recoveryLocationStatus || 'moved_to_safe_location',
      locationName: '',
      locationDescription: item.recoveryLocationDescription || '',
      latitude: item.recoveryLatitude ?? item.latitude ?? null,
      longitude: item.recoveryLongitude ?? item.longitude ?? null,
      accuracy: null,
      capturedAt: null,
      source: 'manual',
    })
    setEditingRecovery(true)
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading item details...
      </div>
    )
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-2xl py-12 text-center">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
          {error || 'Item not found.'}
        </p>
        <Link
          to="/explore"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore
        </Link>
      </div>
    )
  }

  const canManage = Boolean(user?.id && (user.id === item.reporterId || isAdmin))
  const isOwner = Boolean(user?.id && user.id === item.reporterId)
  const isHandedOver =
    item.type === 'found' && item.recoveryLocationStatus === 'handed_over'
  const isMovedToSafeLocation =
    item.type === 'found' && item.recoveryLocationStatus === 'moved_to_safe_location'
  const hasRecoveryCoords = hasRecoveryGeoCoordinates(item)

  const searchUrl = item.exactLocationAuthorized
    ? buildGoogleMapsSearchUrl({
        latitude: item.latitude,
        longitude: item.longitude,
        query: item.locationName || item.building,
      })
    : item.locationName || item.building
      ? buildGoogleMapsSearchUrl({ query: item.locationName || item.building })
      : ''

  // Direct pickup walking directions only appear when authorized, not yet handed over,
  // and — if moved — point only to the updated recovery location rather than the old found spot.
  const directionsUrl =
    item.exactLocationAuthorized && !isHandedOver && !isMovedToSafeLocation
      ? buildGoogleMapsDirectionsUrl({
          latitude: item.latitude,
          longitude: item.longitude,
          destination: item.locationName || item.building,
          travelMode: 'walking',
        })
      : ''

  const recoveryDirectionsUrl =
    item.exactLocationAuthorized && !isHandedOver && hasRecoveryCoords
      ? buildGoogleMapsDirectionsUrl({
          latitude: item.recoveryLatitude,
          longitude: item.recoveryLongitude,
          travelMode: 'walking',
        })
      : ''
  const recoverySearchUrl =
    item.exactLocationAuthorized && !isHandedOver && hasRecoveryCoords
      ? buildGoogleMapsSearchUrl({
          latitude: item.recoveryLatitude,
          longitude: item.recoveryLongitude,
        })
      : ''

  return (
    <div className="space-y-6">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Explore Items
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Item Card */}
        <div className="lg:col-span-2">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="h-72 w-full bg-slate-100 dark:bg-slate-950 sm:h-96">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                  <Package className="h-14 w-14" />
                  <span className="text-xs">No photo attached</span>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    item.type === 'lost'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  }`}
                >
                  {item.type}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {item.category}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {item.status}
                </span>
              </div>

              {editing ? (
                <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
                  <input
                    type="text"
                    required
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm({ ...editForm, category: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {ITEM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editForm.locationName}
                      onChange={(e) =>
                        setEditForm({ ...editForm, locationName: e.target.value })
                      }
                      placeholder="Location / Landmark Name"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={editForm.color}
                      onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                      placeholder="Color"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={editForm.brand}
                      onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                      placeholder="Brand"
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={editForm.locationDescription}
                    onChange={(e) =>
                      setEditForm({ ...editForm, locationDescription: e.target.value })
                    }
                    placeholder="Spot details / landmark notes"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <textarea
                    rows={3}
                    required
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      {savingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                    {item.title}
                  </h1>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                    {item.description}
                  </p>
                </>
              )}

              <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2">
                <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                  <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
                  <span>
                    {item.locationDescription ||
                      item.locationName ||
                      item.building ||
                      'Reported Location'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  <span>Date: {item.eventDate || item.createdAt?.slice(0, 10)}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <User className="h-4 w-4 text-indigo-500" />
                  <span>Reported by {item.reporterName || 'Campus User'}</span>
                </div>
                {(item.color || item.brand) && (
                  <div className="text-slate-700 dark:text-slate-300">
                    Traits: {[item.color, item.brand].filter(Boolean).join(' • ')}
                  </div>
                )}
              </div>

              {/* Location Privacy & Exact Coordinates Box */}
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {item.type === 'found'
                      ? 'Original Found Location (Fixed)'
                      : 'Reported Lost Location'}
                  </span>
                  {item.exactLocationAuthorized ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      Exact Access Authorized
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      Approximate Privacy Mode
                    </span>
                  )}
                </div>

                {item.exactLocationAuthorized && hasGeoCoordinates(item) ? (
                  <p className="mt-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {item.latitude}, {item.longitude}
                    {item.locationSource ? ` • source: ${item.locationSource}` : ''}
                    {typeof item.locationAccuracy === 'number'
                      ? ` • ±${Math.round(item.locationAccuracy)} m`
                      : ''}
                  </p>
                ) : (
                  <p className="mt-1.5 text-slate-600 dark:text-slate-400">
                    Exact GPS coordinates are hidden until ownership verification is
                    approved by the reporter or an administrator.
                  </p>
                )}

                {(hasGeoCoordinates(item) ||
                  (item.type === 'found' &&
                    item.exactLocationAuthorized &&
                    hasRecoveryGeoCoordinates(item))) && (
                  <div className="mt-3">
                    <ItemLocationMap item={item} />
                  </div>
                )}

                {(searchUrl || directionsUrl) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {searchUrl && (
                      <a
                        href={searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {item.exactLocationAuthorized
                          ? 'View Exact Spot in Google Maps'
                          : 'View General Area in Google Maps'}
                      </a>
                    )}
                    {directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Get Directions in Google Maps
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Separate Authorized Recovery Location Section (Found items) */}
              {item.type === 'found' && (
                <div className="mt-4 rounded-2xl border border-purple-200 bg-purple-50/50 p-4 text-xs dark:border-purple-500/30 dark:bg-purple-500/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-purple-900 dark:text-purple-200">
                      Current Recovery / Handover Location
                    </span>
                    <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-purple-800 dark:bg-purple-500/20 dark:text-purple-200">
                      {(item.recoveryLocationStatus || 'at_found_location').replaceAll('_', ' ')}
                    </span>
                  </div>

                  {isMovedToSafeLocation && (
                    <p className="mt-2 flex items-start gap-1.5 text-amber-800 dark:text-amber-300">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Item was moved from its original found spot to a secure handover
                        location. Directions point to this updated recovery spot.
                      </span>
                    </p>
                  )}

                  {isHandedOver && (
                    <p className="mt-2 flex items-start gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        This item has already been handed over to its rightful owner; recovery
                        directions are disabled.
                      </span>
                    </p>
                  )}

                  {item.exactLocationAuthorized ? (
                    <>
                      {item.recoveryLocationDescription && (
                        <p className="mt-2 text-slate-700 dark:text-slate-300">
                          {item.recoveryLocationDescription}
                        </p>
                      )}
                      {hasRecoveryCoords && (
                        <p className="mt-1 font-mono text-[11px] text-purple-700 dark:text-purple-300">
                          {item.recoveryLatitude}, {item.recoveryLongitude}
                        </p>
                      )}
                      {(recoverySearchUrl || recoveryDirectionsUrl) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {recoveryDirectionsUrl && (
                            <a
                              href={recoveryDirectionsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-2 font-semibold text-white hover:bg-purple-500"
                            >
                              <Navigation className="h-3.5 w-3.5" />
                              Get Directions in Google Maps
                            </a>
                          )}
                          {recoverySearchUrl && (
                            <a
                              href={recoverySearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-2 font-semibold text-purple-800 hover:bg-purple-50 dark:border-purple-500/40 dark:bg-slate-900 dark:text-purple-200"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              View Recovery Spot
                            </a>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-slate-600 dark:text-slate-400">
                      Exact recovery location coordinates remain private until an ownership
                      claim is approved.
                    </p>
                  )}

                  {canManage && !editingRecovery && (
                    <button
                      type="button"
                      onClick={startRecoveryEdit}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-purple-300 bg-white px-3 py-1.5 font-semibold text-purple-700 hover:bg-purple-50 dark:border-purple-500/40 dark:bg-slate-900 dark:text-purple-300"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Update Recovery / Handover Location
                    </button>
                  )}

                  {canManage && editingRecovery && (
                    <form
                      onSubmit={handleSaveRecoveryLocation}
                      className="mt-4 space-y-3 border-t border-purple-200 pt-4 dark:border-purple-500/30"
                    >
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Recovery Status
                        </label>
                        <select
                          value={recoveryForm.recoveryLocationStatus}
                          onChange={(e) =>
                            setRecoveryForm({
                              ...recoveryForm,
                              recoveryLocationStatus: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                          <option value="at_found_location">
                            Still at original found location
                          </option>
                          <option value="moved_to_safe_location">
                            Moved to safe recovery office / desk
                          </option>
                          <option value="handed_over">Handed over to owner</option>
                        </select>
                      </div>

                      <GpsLocationPicker
                        mode="recovery"
                        value={recoveryForm}
                        onChange={setRecoveryForm}
                      />

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={savingRecovery}
                          className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-50"
                        >
                          {savingRecovery ? 'Saving...' : 'Save Recovery Location'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRecovery(false)}
                          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {item.tags?.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    >
                      <Tag className="h-3 w-3 text-indigo-500" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {canManage && !editing && (
                <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                      item.status === 'resolved'
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {item.status === 'resolved' ? 'Reopen Listing' : 'Mark as Recovered'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Listing
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: AI Matches & Ownership Claim */}
        <div className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                AI Potential Matches
              </h2>
              {canManage && (
                <button
                  type="button"
                  onClick={handleRunAiMatch}
                  disabled={matching}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {matching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    'Scan Matches'
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              AI suggestions highlight potential opposite-type matches for manual verification.
            </p>

            {matchError && (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{matchError}</p>
            )}
            {matchSource && (
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Engine: {matchSource}
              </p>
            )}

            <div className="mt-4 space-y-3">
              {matches.length > 0 ? (
                matches.map((match) => (
                  <Link
                    key={match.itemId}
                    to={`/items/${match.itemId}`}
                    className="block rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {match.matchScore}% Match
                      </span>
                      <span className="rounded bg-slate-200 px-2 py-0.5 capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {match.confidence}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {match.item?.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {match.reason}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {canManage
                    ? 'Click "Scan Matches" to check open counterpart listings.'
                    : 'No AI match suggestions shown.'}
                </p>
              )}
            </div>
          </section>

          {!isOwner && item.status !== 'resolved' && (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {item.type === 'found' ? 'Submit Ownership Claim' : 'I Found This Item'}
              </h2>

              <form onSubmit={handleSubmitClaim} className="mt-4 space-y-3">
                {item.verificationQuestion && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
                    <span className="font-semibold">Verification Prompt: </span>
                    {item.verificationQuestion}
                  </div>
                )}

                {item.verificationQuestion && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Your Verification Answer
                    </label>
                    <input
                      type="text"
                      required
                      value={verificationAnswer}
                      onChange={(e) => setVerificationAnswer(e.target.value)}
                      placeholder="Describe specific proof only the owner would know..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Message / Campus Handover Notes
                  </label>
                  <textarea
                    rows={3}
                    required={!item.verificationQuestion}
                    value={claimMessage}
                    onChange={(e) => setClaimMessage(e.target.value)}
                    placeholder="Share identifying details or where on campus you can meet..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                {claimError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{claimError}</p>
                )}
                {claimSuccess && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    {claimSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={claimSubmitting}
                  className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {claimSubmitting ? 'Submitting...' : 'Submit Verification Request'}
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Campus Listing?"
        message={`Permanently delete "${item.title}" and remove its stored photos? This action cannot be undone.`}
        confirmLabel="Delete Listing"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  )
}

export default ItemDetailPage
