import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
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
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../constants/campus'
import { useAuth } from '../context/useAuth'
import {
  deleteItem,
  fetchAiMatches,
  fetchItemById,
  submitClaim,
  updateItem,
} from '../services/api'

function ItemDetailPage() {
  const { id } = useParams()
  const { user, isAdmin } = useAuth()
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

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    title: '',
    category: 'Other',
    building: '',
    locationName: '',
    description: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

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
            building: data.building || CAMPUS_ZONES[0].name,
            locationName: data.locationName || '',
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
    setClaimError('')
    setClaimSuccess('')
    setClaimSubmitting(true)
    try {
      await submitClaim({
        itemId: item.id,
        verificationAnswer,
        message: claimMessage,
      })
      setClaimSuccess('Your claim has been sent to the reporter for verification.')
      setVerificationAnswer('')
      setClaimMessage('')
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
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save edits.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDelete = async () => {
    try {
      await deleteItem(item.id)
      navigate('/explore')
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to delete item.')
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-400">
        Loading item details...
      </div>
    )
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-rose-300">{error || 'Item not found.'}</p>
        <Link
          to="/explore"
          className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore
        </Link>
      </div>
    )
  }

  const canManage = Boolean(user?.id && (user.id === item.reporterId || isAdmin))
  const isOwner = Boolean(user?.id && user.id === item.reporterId)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Explore
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-3">
        {/* Main Item Card */}
        <div className="space-y-6 lg:col-span-2">
          <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70">
            <div className="h-72 w-full bg-slate-950 sm:h-96">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-600">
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
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {item.type}
                </span>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                  {item.category}
                </span>
                <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium capitalize text-indigo-300">
                  {item.status}
                </span>
              </div>

              {editing ? (
                <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
                  <input
                    type="text"
                    required
                    value={editForm.title}
                    onChange={(e) =>
                      setEditForm({ ...editForm, title: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm({ ...editForm, category: e.target.value })
                      }
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                    >
                      {ITEM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editForm.building}
                      onChange={(e) =>
                        setEditForm({ ...editForm, building: e.target.value })
                      }
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                    >
                      {CAMPUS_ZONES.map((zone) => (
                        <option key={zone.name} value={zone.name}>
                          {zone.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={editForm.locationName}
                    onChange={(e) =>
                      setEditForm({ ...editForm, locationName: e.target.value })
                    }
                    placeholder="Exact spot"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
                  />
                  <textarea
                    rows={3}
                    required
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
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
                      className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
                    {item.title}
                  </h1>
                  <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-300">
                    {item.description}
                  </p>
                </>
              )}

              <div className="mt-6 grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm sm:grid-cols-2">
                <Link
                  to={
                    item.building
                      ? `/map?building=${encodeURIComponent(item.building)}`
                      : '/map'
                  }
                  className="flex items-center gap-2 text-indigo-300 hover:underline"
                >
                  <MapPin className="h-4 w-4 text-indigo-400" />
                  <span>
                    {item.building || 'Campus'}{' '}
                    {item.locationName ? `• ${item.locationName}` : ''}
                  </span>
                </Link>
                <div className="flex items-center gap-2 text-slate-300">
                  <Calendar className="h-4 w-4 text-indigo-400" />
                  <span>Date: {item.eventDate || item.createdAt?.slice(0, 10)}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <User className="h-4 w-4 text-indigo-400" />
                  <span>Reported by {item.reporterName || 'Campus User'}</span>
                </div>
                {(item.color || item.brand) && (
                  <div className="text-slate-300">
                    Traits:{' '}
                    {[item.color, item.brand].filter(Boolean).join(' • ')}
                  </div>
                )}
              </div>

              {item.tags?.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                    >
                      <Tag className="h-3 w-3 text-indigo-400" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {canManage && !editing && (
                <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-800 pt-5">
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
                    {item.status === 'resolved' ? 'Reopen Listing' : 'Mark as Resolved'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Details
                  </button>

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Listing
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: AI Matches & Claim Action */}
        <div className="space-y-6">
          {/* AI Matches */}
          <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                AI Potential Matches
              </h2>
              {canManage && (
                <button
                  type="button"
                  onClick={handleRunAiMatch}
                  disabled={matching}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {matching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    'Scan Matches'
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {canManage
                ? `Compares this ${item.type} item against open ${item.type === 'lost' ? 'found' : 'lost'} items on campus.`
                : 'AI matching runs automatically when the reporter publishes or scans this item.'}
            </p>

            {matchError && (
              <p className="mt-2 text-xs text-rose-300">{matchError}</p>
            )}

            {matchSource && (
              <p className="mt-2 text-[11px] uppercase tracking-wider text-indigo-300">
                Engine: {matchSource}
              </p>
            )}

            <div className="mt-4 space-y-3">
              {matches.length > 0 ? (
                matches.map((match) => (
                  <Link
                    key={match.itemId}
                    to={`/items/${match.itemId}`}
                    className="block rounded-xl border border-slate-800 bg-slate-950/70 p-3 transition hover:border-indigo-500/60"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-300">
                        {match.matchScore}% Match
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 capitalize text-slate-300">
                        {match.confidence}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-white">
                      {match.item?.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{match.reason}</p>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500">
                  {canManage
                    ? 'Click “Scan Matches” to find likely counterpart reports.'
                    : 'No AI matches displayed for this listing yet.'}
                </p>
              )}
            </div>
          </section>

          {/* Claim Box */}
          {!isOwner && item.status !== 'resolved' && (
            <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {item.type === 'found' ? 'Claim This Item' : 'I Found This Item'}
              </h2>

              {!user ? (
                <div className="mt-3 text-xs text-slate-400">
                  <p>Sign in to verify ownership or coordinate handover.</p>
                  <Link
                    to="/auth"
                    className="mt-3 inline-block rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500"
                  >
                    Sign In
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmitClaim} className="mt-4 space-y-3">
                  {item.verificationQuestion && (
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200">
                      <span className="font-semibold">Reporter Question: </span>
                      {item.verificationQuestion}
                    </div>
                  )}

                  {item.verificationQuestion && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Your Verification Answer
                      </label>
                      <input
                        type="text"
                        required
                        value={verificationAnswer}
                        onChange={(e) => setVerificationAnswer(e.target.value)}
                        placeholder="Provide specific proof..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Message / Handover Details
                    </label>
                    <textarea
                      rows={3}
                      required={!item.verificationQuestion}
                      value={claimMessage}
                      onChange={(e) => setClaimMessage(e.target.value)}
                      placeholder="Describe distinguishing details or where we can meet on campus..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  {claimError && (
                    <p className="text-xs text-rose-300">{claimError}</p>
                  )}
                  {claimSuccess && (
                    <p className="text-xs text-emerald-300">{claimSuccess}</p>
                  )}

                  <button
                    type="submit"
                    disabled={claimSubmitting}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {claimSubmitting ? 'Submitting...' : 'Submit Verification Request'}
                  </button>
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

export default ItemDetailPage
