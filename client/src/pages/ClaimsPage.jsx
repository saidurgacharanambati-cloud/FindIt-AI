import {
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  Navigation,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import {
  fetchClaims,
  reviewClaim,
  verifyClaimWithAI,
} from '../services/api'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasGeoCoordinates,
} from '../utils/mapHelpers'

const STATUS_BADGES = {
  pending:
    'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  approved:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  rejected:
    'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
}

function ClaimsPage() {
  const { realtimeTick, refreshUnreadCount } = useAuth()
  const { pushToast } = useToast()

  const [data, setData] = useState({ incoming: [], outgoing: [], recoveries: [] })
  const [loading, setLoading] = useState(true)
  const [assessments, setAssessments] = useState({})
  const [verifyingId, setVerifyingId] = useState(null)
  const [reviewerNotes, setReviewerNotes] = useState({})
  const [pendingAction, setPendingAction] = useState(null)
  const [processing, setProcessing] = useState(false)

  const loadClaims = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchClaims()
      setData({
        incoming: res.incoming || [],
        outgoing: res.outgoing || [],
        recoveries: res.recoveries || [],
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Unable to Load Claims',
        message: err.response?.data?.error || 'Could not fetch ownership claims.',
      })
    } finally {
      setLoading(false)
    }
  }, [pushToast])

  useEffect(() => {
    let active = true
    fetchClaims()
      .then((res) => {
        if (!active) return
        setData({
          incoming: res.incoming || [],
          outgoing: res.outgoing || [],
          recoveries: res.recoveries || [],
        })
      })
      .catch((err) => {
        if (!active) return
        pushToast({
          type: 'error',
          title: 'Unable to Load Claims',
          message: err.response?.data?.error || 'Could not fetch ownership claims.',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [pushToast, realtimeTick])

  const handleAiVerify = async (claimId) => {
    setVerifyingId(claimId)
    try {
      const assessment = await verifyClaimWithAI(claimId)
      setAssessments((prev) => ({ ...prev, [claimId]: assessment }))
      pushToast({
        type: 'success',
        title: 'Advisory Assessment Ready',
        message: 'Review the claimant answer manually before deciding.',
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'AI Verification Failed',
        message: err.response?.data?.error || 'Gemini verification is temporarily unavailable.',
      })
    } finally {
      setVerifyingId(null)
    }
  }

  const handleConfirmReview = async () => {
    if (!pendingAction) return
    setProcessing(true)
    try {
      await reviewClaim(pendingAction.claim.id, {
        status: pendingAction.status,
        reviewerNote: reviewerNotes[pendingAction.claim.id] || '',
      })
      pushToast({
        type: 'success',
        title:
          pendingAction.status === 'approved' ? 'Claim Approved' : 'Claim Declined',
        message:
          pendingAction.status === 'approved'
            ? 'Handover contact details have been unlocked and recovery recorded.'
            : 'The claimant has been notified of the decision.',
      })
      setPendingAction(null)
      await loadClaims()
      refreshUnreadCount()
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Review Failed',
        message: err.response?.data?.error || 'Unable to update claim status.',
      })
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Ownership Claims &amp; Verification
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review verification proof on your listings or track claims you submitted.
          AI checks remain strictly advisory; human confirmation is required before handover.
        </p>
      </div>

      {loading ? (
        <ListSkeleton count={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Incoming Claims */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Incoming Claims ({data.incoming.length})
            </h2>

            {data.incoming.length > 0 ? (
              data.incoming.map((claim) => {
                const assessment = assessments[claim.id] || claim.aiAssessment
                return (
                  <div
                    key={claim.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/items/${claim.itemId}`}
                        className="text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {claim.itemTitle}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                          STATUS_BADGES[claim.status] || STATUS_BADGES.pending
                        }`}
                      >
                        {claim.status}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      Claimant: <strong>{claim.claimantName}</strong>
                      {claim.status === 'approved' && claim.claimantEmail
                        ? ` (${claim.claimantEmail})`
                        : ' (email unlocked only after approval)'}
                    </p>

                    {claim.verificationAnswer && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                        <span className="font-semibold">Verification Answer: </span>
                        {claim.verificationAnswer}
                      </div>
                    )}

                    {claim.message && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {claim.message}
                      </p>
                    )}

                    {assessment && (
                      <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-100">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                            <Sparkles className="h-3.5 w-3.5" />
                            Gemini Advisory ({assessment.confidenceScore}% •{' '}
                            {assessment.matchLikelihood})
                          </span>
                          <span className="uppercase">{assessment.recommendedAction}</span>
                        </div>
                        <p className="mt-1">{assessment.summary}</p>
                      </div>
                    )}

                    {claim.status === 'pending' && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <input
                          type="text"
                          value={reviewerNotes[claim.id] || ''}
                          onChange={(e) =>
                            setReviewerNotes((prev) => ({
                              ...prev,
                              [claim.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional handover instructions or decline reason..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleAiVerify(claim.id)}
                            disabled={verifyingId === claim.id}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                          >
                            {verifyingId === claim.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            AI Verify
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ claim, status: 'approved' })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve Handover
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({ claim, status: 'rejected' })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      </div>
                    )}

                    {claim.status === 'approved' && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Approved for safe campus handover. Coordinate pickup in a
                          public campus location such as the Student Union or Library desk.
                        </span>
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="No incoming claims"
                description="When another student claims one of your reported items, their verification response appears here."
              />
            )}
          </section>

          {/* Outgoing Claims */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Claims You Submitted ({data.outgoing.length})
            </h2>

            {data.outgoing.length > 0 ? (
              data.outgoing.map((claim) => (
                <div
                  key={claim.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/items/${claim.itemId}`}
                      className="text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {claim.itemTitle}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                        STATUS_BADGES[claim.status] || STATUS_BADGES.pending
                      }`}
                    >
                      {claim.status}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Submitted {claim.createdAt?.slice(0, 10)}
                  </p>

                  {claim.verificationAnswer && (
                    <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                      <strong>Your Answer:</strong> {claim.verificationAnswer}
                    </p>
                  )}
                  {claim.message && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      {claim.message}
                    </p>
                  )}
                  {claim.reviewerNote && (
                    <p className="mt-2 text-xs italic text-slate-600 dark:text-slate-300">
                      Reviewer note: {claim.reviewerNote}
                    </p>
                  )}

                  {claim.status === 'approved' && (
                    <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                      {claim.ownerEmail && (
                        <p className="font-semibold">
                          Approved Handover Contact: {claim.ownerName} ({claim.ownerEmail})
                        </p>
                      )}
                      {claim.authorizedLocation && (
                        <>
                          <p>
                            <strong>
                              {claim.authorizedLocation.isRecoveryLocation
                                ? 'Authorized Recovery Spot:'
                                : 'Authorized Item Location:'}
                            </strong>{' '}
                            {claim.authorizedLocation.recoveryLocationDescription ||
                              claim.authorizedLocation.locationDescription ||
                              claim.authorizedLocation.locationName ||
                              claim.authorizedLocation.building ||
                              'Coordinate handover with reporter'}
                          </p>
                          {claim.recoveryLocationStatus === 'handed_over' ? (
                            <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                              Item already handed over — recovery pickup completed.
                            </p>
                          ) : hasGeoCoordinates(claim.authorizedLocation) ? (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <a
                                href={buildGoogleMapsDirectionsUrl({
                                  latitude: claim.authorizedLocation.latitude,
                                  longitude: claim.authorizedLocation.longitude,
                                  travelMode: 'walking',
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                              >
                                <Navigation className="h-3.5 w-3.5" />
                                Get Directions in Google Maps
                              </a>
                              <a
                                href={buildGoogleMapsSearchUrl({
                                  latitude: claim.authorizedLocation.latitude,
                                  longitude: claim.authorizedLocation.longitude,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-200"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                View Spot in Google Maps
                              </a>
                              <Link
                                to={`/items/${claim.itemId}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-200"
                              >
                                View Item &amp; Map
                              </Link>
                            </div>
                          ) : (
                            <Link
                              to={`/items/${claim.itemId}`}
                              className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-emerald-800 underline dark:text-emerald-200"
                            >
                              View Item Details
                            </Link>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="No outgoing claims yet"
                description="Explore campus reports and submit ownership proof if you spot your missing belonging."
                action={
                  <Link
                    to="/explore"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Explore Items
                  </Link>
                }
              />
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        destructive={pendingAction?.status === 'rejected'}
        title={
          pendingAction?.status === 'approved'
            ? 'Approve Ownership Claim?'
            : 'Decline Ownership Claim?'
        }
        message={
          pendingAction?.status === 'approved'
            ? `Approving this claim marks "${pendingAction?.claim?.itemTitle}" as resolved, creates a recovery record, and shares your contact email with ${pendingAction?.claim?.claimantName} for campus handover.`
            : `Declining this claim notifies ${pendingAction?.claim?.claimantName} that ownership verification was not confirmed.`
        }
        confirmLabel={
          pendingAction?.status === 'approved' ? 'Approve Handover' : 'Decline Claim'
        }
        loading={processing}
        onConfirm={handleConfirmReview}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  )
}

export default ClaimsPage
