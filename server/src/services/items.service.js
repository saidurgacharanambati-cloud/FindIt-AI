import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import {
  approximateCoordinate,
  parseAccuracyMeters,
  parseCapturedAt,
  parseLocationSource,
} from '../utils/geo.js'
import { ITEM_CATEGORIES, orchestrateNewItemAgents } from './ai.service.js'
import {
  createSignedImageUrl,
  deleteItemImages,
  uploadItemImageToStorage,
} from './storage.service.js'

const VALID_TYPES = new Set(['lost', 'found'])
const VALID_STATUSES = new Set(['open', 'matched', 'resolved'])

function requireSupabase() {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    throw new HttpError(
      503,
      'Supabase PostgreSQL is not configured on the server. Add SUPABASE_URL and SUPABASE_SECRET_KEY in server/.env.',
    )
  }
  return supabase
}

function parseTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 10)
  }
  if (typeof rawTags === 'string') {
    return rawTags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10)
  }
  return []
}

function parseCoord(val) {
  if (val === undefined || val === null || val === '') return null
  const num = Number(val)
  if (!Number.isFinite(num) || num < 0 || num > 100) return null
  return Number(num.toFixed(2))
}

export function parseGeoPair(rawLat, rawLng) {
  const latEmpty = rawLat === undefined || rawLat === null || rawLat === ''
  const lngEmpty = rawLng === undefined || rawLng === null || rawLng === ''

  if (latEmpty && lngEmpty) {
    return { latitude: null, longitude: null }
  }
  if (latEmpty !== lngEmpty) {
    throw new HttpError(
      400,
      'Provide both latitude and longitude together, or leave both empty.',
    )
  }

  const lat = Number(rawLat)
  const lng = Number(rawLng)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new HttpError(400, 'Latitude must be between -90 and 90.')
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new HttpError(400, 'Longitude must be between -180 and 180.')
  }

  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  }
}

export function sanitizeItemCoordinatesForViewer(
  row,
  viewer,
  { exact = true } = {},
) {
  if (!viewer?.id) {
    return {
      coordinates: null,
      latitude: null,
      longitude: null,
    }
  }
  const rawLat =
    row.latitude !== undefined && row.latitude !== null ? Number(row.latitude) : null
  const rawLng =
    row.longitude !== undefined && row.longitude !== null ? Number(row.longitude) : null

  if (!exact) {
    return {
      coordinates: null,
      latitude: approximateCoordinate(rawLat),
      longitude: approximateCoordinate(rawLng),
    }
  }

  return {
    coordinates:
      row.coord_x !== null && row.coord_y !== null
        ? { x: Number(row.coord_x), y: Number(row.coord_y) }
        : null,
    latitude: rawLat,
    longitude: rawLng,
  }
}

export function canViewerSeeExactLocation(row, viewer, approvedItemIds = null) {
  if (!viewer?.id) return false
  if (viewer.role === 'admin' || viewer.id === row.reporter_id) return true
  return Boolean(approvedItemIds && approvedItemIds.has(row.id))
}

function isMissingGeoColumnError(error) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* does not exist|Could not find the '.*' column/i.test(error.message || '')
  )
}

function tableForType(type) {
  return type === 'lost' ? 'lost_items' : 'found_items'
}

export function canViewerSeeReporterEmail(viewer, reporterId) {
  return Boolean(viewer?.id && (viewer.id === reporterId || viewer.role === 'admin'))
}

async function hydrateItems(supabase, rows, type, viewer = null, includePrivateHints = false) {
  if (!rows || rows.length === 0) return []

  const ids = rows.map((r) => r.id)
  const reporterIds = [...new Set(rows.map((r) => r.reporter_id))]
  const idColumn = type === 'lost' ? 'lost_item_id' : 'found_item_id'

  const queries = [
    supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', reporterIds),
    supabase
      .from('item_images')
      .select('id, storage_path, lost_item_id, found_item_id, is_primary')
      .eq('item_type', type)
      .in(idColumn, ids),
    supabase
      .from('verification_questions')
      .select('id, question_text, expected_answer_hint, lost_item_id, found_item_id, created_at')
      .eq('item_type', type)
      .in(idColumn, ids),
  ]

  if (viewer?.id && viewer.role !== 'admin' && viewer.id !== '__internal_matcher__') {
    queries.push(
      supabase
        .from('ownership_claims')
        .select(`${idColumn}`)
        .eq('claimant_id', viewer.id)
        .eq('status', 'approved')
        .eq('item_type', type)
        .in(idColumn, ids),
    )
  }

  const [{ data: profiles }, { data: images }, { data: questions }, approvedRes] =
    await Promise.all(queries)

  const approvedItemIds = new Set(
    (approvedRes?.data || []).map((row) => row[idColumn]).filter(Boolean),
  )

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]))
  const imageMap = new Map()
  for (const img of images || []) {
    const key = img[idColumn]
    if (!imageMap.has(key) || img.is_primary) {
      imageMap.set(key, img)
    }
  }

  const questionMap = new Map()
  for (const q of questions || []) {
    const key = q[idColumn]
    if (!questionMap.has(key)) {
      questionMap.set(key, q)
    }
  }

  return Promise.all(
    rows.map(async (row) => {
      const profile = profileMap.get(row.reporter_id)
      const img = imageMap.get(row.id)
      const question = questionMap.get(row.id)
      const imageUrl = img ? await createSignedImageUrl(img.storage_path) : ''
      const canSeePrivateHint =
        includePrivateHints ||
        (viewer && (viewer.id === row.reporter_id || viewer.role === 'admin'))
      const canSeeEmail = canViewerSeeReporterEmail(viewer, row.reporter_id)
      const isExactLocationAuthorized = canViewerSeeExactLocation(
        row,
        viewer,
        approvedItemIds,
      )
      const sanitizedCoords = sanitizeItemCoordinatesForViewer(row, viewer, {
        exact: isExactLocationAuthorized,
      })
      const hasAnyCoords =
        sanitizedCoords.latitude !== null && sanitizedCoords.longitude !== null

      return {
        id: row.id,
        type,
        status: row.status,
        title: row.title,
        description: row.description,
        category: row.category,
        color: row.color || '',
        brand: row.brand || '',
        tags: row.tags || [],
        building: row.building || '',
        locationName: viewer?.id ? row.location_name || '' : '',
        locationDescription: viewer?.id ? row.location_description || '' : '',
        locationId: row.location_id || null,
        ...sanitizedCoords,
        exactLocationAuthorized: isExactLocationAuthorized,
        isApproximateLocation: Boolean(
          viewer?.id && !isExactLocationAuthorized && hasAnyCoords,
        ),
        locationAccuracy:
          isExactLocationAuthorized &&
          row.location_accuracy !== undefined &&
          row.location_accuracy !== null
            ? Number(row.location_accuracy)
            : null,
        locationCapturedAt: isExactLocationAuthorized
          ? row.location_captured_at || null
          : null,
        locationSource: isExactLocationAuthorized ? row.location_source || null : null,
        ...(type === 'found'
          ? {
              recoveryLocationStatus:
                row.recovery_location_status || 'at_found_location',
              recoveryLatitude:
                isExactLocationAuthorized &&
                row.recovery_latitude !== undefined &&
                row.recovery_latitude !== null
                  ? Number(row.recovery_latitude)
                  : null,
              recoveryLongitude:
                isExactLocationAuthorized &&
                row.recovery_longitude !== undefined &&
                row.recovery_longitude !== null
                  ? Number(row.recovery_longitude)
                  : null,
              recoveryLocationDescription: isExactLocationAuthorized
                ? row.recovery_location_description || ''
                : '',
              recoveryLocationUpdatedAt: isExactLocationAuthorized
                ? row.recovery_location_updated_at || null
                : null,
            }
          : {}),
        eventDate: row.event_date,
        verificationQuestion: question?.question_text || '',
        verificationQuestionId: question?.id || null,
        ...(canSeePrivateHint && question?.expected_answer_hint
          ? { expectedAnswerHint: question.expected_answer_hint }
          : {}),
        imageUrl,
        storagePath: canSeeEmail ? img?.storage_path || '' : '',
        reporterId: row.reporter_id,
        reporterName: profile?.full_name || 'Campus User',
        ...(canSeeEmail ? { reporterEmail: profile?.email || '' } : {}),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    }),
  )
}

export async function getCampusStats() {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return {
      configured: false,
      total: 0,
      lostOpen: 0,
      foundOpen: 0,
      resolved: 0,
    }
  }

  const [{ data: lostRows, error: lostErr }, { data: foundRows, error: foundErr }] =
    await Promise.all([
      supabase.from('lost_items').select('status'),
      supabase.from('found_items').select('status'),
    ])

  if (lostErr || foundErr) {
    return {
      configured: false,
      total: 0,
      lostOpen: 0,
      foundOpen: 0,
      resolved: 0,
    }
  }

  let lostOpen = 0
  let foundOpen = 0
  let resolved = 0

  for (const row of lostRows || []) {
    if (row.status === 'resolved') resolved += 1
    else lostOpen += 1
  }
  for (const row of foundRows || []) {
    if (row.status === 'resolved') resolved += 1
    else foundOpen += 1
  }

  return {
    configured: true,
    total: (lostRows?.length || 0) + (foundRows?.length || 0),
    lostOpen,
    foundOpen,
    resolved,
  }
}

async function queryItemTable(supabase, type, filters, limit) {
  let query = supabase
    .from(tableForType(type))
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (filters.status && VALID_STATUSES.has(filters.status)) {
    query = query.eq('status', filters.status)
  }
  if (filters.reporterId) {
    query = query.eq('reporter_id', filters.reporterId)
  }
  if (filters.category && filters.category !== 'All') {
    query = query.eq('category', filters.category)
  }
  if (filters.building && filters.building !== 'All') {
    query = query.ilike('building', filters.building)
  }

  if (filters.dateFrom) {
    query = query.gte('event_date', filters.dateFrom)
  }
  if (filters.dateTo) {
    query = query.lte('event_date', filters.dateTo)
  }

  const { data, error } = await query
  if (error) {
    throw new HttpError(500, `Failed to query ${type} items: ${error.message}`)
  }

  return data || []
}

export async function listItems(filters = {}, viewer = null) {
  const supabase = requireSupabase()
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 50))
  const requestedType =
    filters.type && VALID_TYPES.has(filters.type) ? filters.type : null

  const typesToQuery = requestedType ? [requestedType] : ['lost', 'found']
  const rawGroups = await Promise.all(
    typesToQuery.map(async (t) => ({
      type: t,
      rows: await queryItemTable(supabase, t, filters, limit),
    })),
  )

  const hydratedGroups = await Promise.all(
    rawGroups.map((group) => hydrateItems(supabase, group.rows, group.type, viewer)),
  )

  let items = hydratedGroups.flat()

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase()
    items = items.filter((item) => {
      const haystack = [
        item.title,
        item.description,
        item.category,
        item.color,
        item.brand,
        item.locationName,
        item.building,
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }

  if (filters.sort === 'oldest') {
    items.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''))
  } else {
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  }
  return items.slice(0, limit)
}

export async function getItemById(id, viewer = null, options = {}) {
  const supabase = requireSupabase()
  const preferredType = VALID_TYPES.has(options.type) ? options.type : null
  const typesToCheck = preferredType ? [preferredType] : ['lost', 'found']

  for (const type of typesToCheck) {
    const { data, error } = await supabase
      .from(tableForType(type))
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new HttpError(500, error.message)
    }
    if (data) {
      const [hydrated] = await hydrateItems(
        supabase,
        [data],
        type,
        viewer,
        Boolean(options.includePrivateHints),
      )
      return hydrated
    }
  }

  throw new HttpError(404, 'Item not found.')
}

export async function listOppositeOpenItems(item) {
  const oppositeType = item.type === 'lost' ? 'found' : 'lost'
  const items = await listItems(
    { type: oppositeType, status: 'open', limit: 40 },
    { id: '__internal_matcher__', role: 'admin' },
  )
  return items.filter((candidate) => candidate.id !== item.id)
}

export async function createItem(body, file, user) {
  const supabase = requireSupabase()

  const type = String(body.type || '').toLowerCase()
  if (!VALID_TYPES.has(type)) {
    throw new HttpError(400, 'Item type must be "lost" or "found".')
  }

  const title = String(body.title || '').trim()
  const description = String(body.description || '').trim()
  if (!title || !description) {
    throw new HttpError(400, 'Title and description are required.')
  }

  const category = ITEM_CATEGORIES.includes(body.category) ? body.category : 'Other'
  const building = String(body.building || '').trim().slice(0, 80)

  const coordX = parseCoord(body.coordX)
  const coordY = parseCoord(body.coordY)
  const { latitude, longitude } = parseGeoPair(body.latitude, body.longitude)
  const locationAccuracy = parseAccuracyMeters(body.locationAccuracy)
  const locationCapturedAt = parseCapturedAt(body.locationCapturedAt)
  const locationSource = parseLocationSource(
    body.locationSource,
    latitude !== null && longitude !== null,
  )
  const locationDescription = String(body.locationDescription || '')
    .trim()
    .slice(0, 300)

  const basePayload = {
    reporter_id: user.id,
    location_id: null,
    title: title.slice(0, 120),
    description: description.slice(0, 2000),
    category,
    color: String(body.color || '').trim().slice(0, 50),
    brand: String(body.brand || '').trim().slice(0, 60),
    tags: parseTags(body.tags),
    building,
    location_name: String(body.locationName || '').trim().slice(0, 120),
    coord_x: coordX,
    coord_y: coordY,
    event_date: String(body.eventDate || new Date().toISOString().slice(0, 10)),
    status: 'open',
  }

  const geoPayload =
    latitude !== null && longitude !== null
      ? { ...basePayload, latitude, longitude }
      : basePayload

  const extendedPayload = {
    ...geoPayload,
    location_accuracy: locationAccuracy,
    location_captured_at: locationCapturedAt,
    location_source: locationSource,
    location_description: locationDescription,
  }

  if (type === 'found') {
    const VALID_RECOVERY_STATUSES = new Set([
      'at_found_location',
      'moved_to_safe_location',
      'handed_over',
    ])
    const recoveryStatus = VALID_RECOVERY_STATUSES.has(body.recoveryLocationStatus)
      ? body.recoveryLocationStatus
      : 'at_found_location'
    const { latitude: recLat, longitude: recLng } = parseGeoPair(
      body.recoveryLatitude,
      body.recoveryLongitude,
    )
    extendedPayload.recovery_location_status = recoveryStatus
    if (recLat !== null && recLng !== null) {
      extendedPayload.recovery_latitude = recLat
      extendedPayload.recovery_longitude = recLng
      extendedPayload.recovery_location_updated_at = new Date().toISOString()
    }
    if (body.recoveryLocationDescription) {
      extendedPayload.recovery_location_description = String(
        body.recoveryLocationDescription,
      )
        .trim()
        .slice(0, 300)
    }
  }

  let { data: createdRow, error: insertError } = await supabase
    .from(tableForType(type))
    .insert(extendedPayload)
    .select()
    .single()

  if (insertError && isMissingGeoColumnError(insertError)) {
    const geoRetry = await supabase
      .from(tableForType(type))
      .insert(geoPayload)
      .select()
      .single()
    createdRow = geoRetry.data
    insertError = geoRetry.error
  }

  if (insertError && isMissingGeoColumnError(insertError)) {
    const baseRetry = await supabase
      .from(tableForType(type))
      .insert(basePayload)
      .select()
      .single()
    createdRow = baseRetry.data
    insertError = baseRetry.error
  }

  if (insertError) {
    throw new HttpError(500, `Failed to save item report: ${insertError.message}`)
  }

  if (file) {
    await uploadItemImageToStorage({
      file,
      userId: user.id,
      itemType: type,
      itemId: createdRow.id,
    })
  }

  const questionText = String(body.verificationQuestion || '').trim().slice(0, 300)
  const expectedAnswerHint = String(body.expectedAnswerHint || '').trim().slice(0, 300)
  if (questionText) {
    const { error: vqError } = await supabase.from('verification_questions').insert({
      item_type: type,
      lost_item_id: type === 'lost' ? createdRow.id : null,
      found_item_id: type === 'found' ? createdRow.id : null,
      question_text: questionText,
      expected_answer_hint: expectedAnswerHint,
      created_by: user.id,
    })

    if (vqError) {
      throw new HttpError(500, `Failed to save verification question: ${vqError.message}`)
    }
  }

  const createdItem = await getItemById(createdRow.id, user, { type })

  let initialMatches = []
  try {
    const candidates = await listOppositeOpenItems(createdItem)
    const { matches } = await orchestrateNewItemAgents({
      item: createdItem,
      candidates,
    })
    initialMatches = matches
  } catch (error) {
    console.warn('Post-create AI orchestration skipped:', error.message)
  }

  return { item: createdItem, initialMatches }
}

export async function updateItem(id, updates, user) {
  const supabase = requireSupabase()
  const existing = await getItemById(id, user)

  if (existing.reporterId !== user.id && user.role !== 'admin') {
    throw new HttpError(403, 'Only the item reporter or an administrator can update this listing.')
  }

  const allowedUpdates = {}
  if (updates.status && VALID_STATUSES.has(updates.status)) {
    allowedUpdates.status = updates.status
  }
  if (typeof updates.title === 'string' && updates.title.trim()) {
    allowedUpdates.title = updates.title.trim().slice(0, 120)
  }
  if (typeof updates.description === 'string' && updates.description.trim()) {
    allowedUpdates.description = updates.description.trim().slice(0, 2000)
  }
  if (updates.category && ITEM_CATEGORIES.includes(updates.category)) {
    allowedUpdates.category = updates.category
  }
  if (typeof updates.color === 'string') {
    allowedUpdates.color = updates.color.trim().slice(0, 50)
  }
  if (typeof updates.brand === 'string') {
    allowedUpdates.brand = updates.brand.trim().slice(0, 60)
  }
  if (updates.tags !== undefined) {
    allowedUpdates.tags = parseTags(updates.tags)
  }
  if (typeof updates.locationName === 'string') {
    allowedUpdates.location_name = updates.locationName.trim().slice(0, 120)
  }
  if (typeof updates.building === 'string') {
    allowedUpdates.building = updates.building.trim().slice(0, 80)
  }
  if (typeof updates.eventDate === 'string' && updates.eventDate.trim()) {
    allowedUpdates.event_date = updates.eventDate.trim().slice(0, 20)
  }

  const hasGeoInput =
    updates.latitude !== undefined || updates.longitude !== undefined
  if (
    hasGeoInput &&
    existing.type === 'found' &&
    existing.latitude !== null &&
    existing.longitude !== null &&
    user.role !== 'admin'
  ) {
    throw new HttpError(
      400,
      'Original found-item location is fixed after submission. Use the recovery location update if the item was moved.',
    )
  }

  let baseGeoUpdates = { ...allowedUpdates }
  let extendedGeoUpdates = { ...allowedUpdates }
  if (hasGeoInput) {
    const { latitude: parsedLat, longitude: parsedLng } = parseGeoPair(
      updates.latitude,
      updates.longitude,
    )
    baseGeoUpdates = {
      ...allowedUpdates,
      latitude: parsedLat,
      longitude: parsedLng,
    }
    extendedGeoUpdates = { ...baseGeoUpdates }
    if (updates.locationAccuracy !== undefined) {
      extendedGeoUpdates.location_accuracy = parseAccuracyMeters(updates.locationAccuracy)
    }
    if (updates.locationCapturedAt !== undefined) {
      extendedGeoUpdates.location_captured_at = parseCapturedAt(updates.locationCapturedAt)
    }
    if (updates.locationSource !== undefined) {
      extendedGeoUpdates.location_source = parseLocationSource(
        updates.locationSource,
        parsedLat !== null && parsedLng !== null,
      )
    }
  }

  if (typeof updates.locationDescription === 'string') {
    extendedGeoUpdates.location_description = updates.locationDescription.trim().slice(0, 300)
  }

  const table = tableForType(existing.type)
  let { error } = await supabase.from(table).update(extendedGeoUpdates).eq('id', id)
  if (error && isMissingGeoColumnError(error)) {
    const geoRetry = await supabase.from(table).update(baseGeoUpdates).eq('id', id)
    error = geoRetry.error
  }
  if (error && isMissingGeoColumnError(error)) {
    const retry = await supabase.from(table).update(allowedUpdates).eq('id', id)
    error = retry.error
  }
  if (error) {
    throw new HttpError(500, `Failed to update item: ${error.message}`)
  }

  if (user.role === 'admin' && existing.reporterId !== user.id) {
    await supabase.from('admin_activity_logs').insert({
      admin_id: user.id,
      action: 'update_item',
      target_table: table,
      target_id: id,
      details: allowedUpdates,
    })
  }

  return getItemById(id, user, { type: existing.type })
}

export async function updateRecoveryLocation(id, payload, user) {
  const supabase = requireSupabase()
  const existing = await getItemById(id, user)

  if (existing.type !== 'found') {
    throw new HttpError(400, 'Recovery location updates apply only to found item reports.')
  }
  if (existing.reporterId !== user.id && user.role !== 'admin') {
    throw new HttpError(
      403,
      'Only the found-item reporter or an administrator can update the recovery location.',
    )
  }

  const VALID_RECOVERY_STATUSES = new Set([
    'at_found_location',
    'moved_to_safe_location',
    'handed_over',
  ])
  const recoveryStatus = VALID_RECOVERY_STATUSES.has(payload?.recoveryLocationStatus)
    ? payload.recoveryLocationStatus
    : 'moved_to_safe_location'

  const { latitude: recLat, longitude: recLng } = parseGeoPair(
    payload?.recoveryLatitude,
    payload?.recoveryLongitude,
  )
  const recDesc = String(payload?.recoveryLocationDescription || '')
    .trim()
    .slice(0, 300)

  if (recoveryStatus === 'moved_to_safe_location' && recLat === null && !recDesc) {
    throw new HttpError(
      400,
      'Provide a safe recovery coordinate or description when moving an item.',
    )
  }

  const updatePayload = {
    recovery_location_status: recoveryStatus,
    recovery_latitude: recLat,
    recovery_longitude: recLng,
    recovery_location_description: recDesc,
    recovery_location_updated_at: new Date().toISOString(),
  }

  let schemaMigrationPending = false
  const { error } = await supabase
    .from('found_items')
    .update(updatePayload)
    .eq('id', id)

  if (error) {
    if (isMissingGeoColumnError(error)) {
      schemaMigrationPending = true
    } else {
      throw new HttpError(500, `Failed to update recovery location: ${error.message}`)
    }
  }

  if (user.role === 'admin' && existing.reporterId !== user.id) {
    await supabase.from('admin_activity_logs').insert({
      admin_id: user.id,
      action: 'update_recovery_location',
      target_table: 'found_items',
      target_id: id,
      details: { recoveryLocationStatus: recoveryStatus },
    })
  }

  const updatedItem = await getItemById(id, user, { type: 'found' })
  return { item: updatedItem, schemaMigrationPending }
}

export async function deleteItem(id, user) {
  const supabase = requireSupabase()
  const existing = await getItemById(id, user)

  if (existing.reporterId !== user.id && user.role !== 'admin') {
    throw new HttpError(403, 'Only the item reporter or an administrator can delete this listing.')
  }

  await deleteItemImages({
    itemType: existing.type,
    itemId: id,
    requester: user,
  })

  const table = tableForType(existing.type)
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) {
    throw new HttpError(500, `Failed to delete item: ${error.message}`)
  }

  if (user.role === 'admin' && existing.reporterId !== user.id) {
    await supabase.from('admin_activity_logs').insert({
      admin_id: user.id,
      action: 'delete_item',
      target_table: table,
      target_id: id,
      details: { title: existing.title },
    })
  }

  return { deleted: true, id }
}
