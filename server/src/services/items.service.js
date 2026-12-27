import { getSupabaseAdmin } from '../config/supabase.js'
import { HttpError } from '../middleware/error.middleware.js'
import { ITEM_CATEGORIES, orchestrateNewItemAgents } from './ai.service.js'
import {
  createSignedImageUrl,
  deleteItemImages,
  uploadItemImageToStorage,
} from './storage.service.js'

const VALID_TYPES = new Set(['lost', 'found'])
const VALID_STATUSES = new Set(['open', 'matched', 'resolved'])

const FALLBACK_CAMPUS_LOCATIONS = [
  {
    shortCode: 'LIB',
    name: 'Central Library',
    description: 'Reading halls, study pods, and main circulation desk',
    gridX: 46,
    gridY: 32,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'SUN',
    name: 'Student Union',
    description: 'Campus lounge, club offices, and info counter',
    gridX: 30,
    gridY: 56,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'ENG',
    name: 'Engineering Block A',
    description: 'Computer science labs, auditorium, and atrium',
    gridX: 72,
    gridY: 28,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'SCI',
    name: 'Science & Labs Wing',
    description: 'Chemistry, physics, and innovation labs',
    gridX: 76,
    gridY: 58,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'CAF',
    name: 'Main Cafeteria',
    description: 'Dining court, coffee kiosk, and outdoor patio',
    gridX: 50,
    gridY: 74,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'LHC',
    name: 'Lecture Hall Complex',
    description: 'Main lecture theaters and seminar rooms',
    gridX: 18,
    gridY: 38,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'SPT',
    name: 'Sports Complex',
    description: 'Gymnasium, lockers, and track field',
    gridX: 24,
    gridY: 16,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
  {
    shortCode: 'HST',
    name: 'Hostel Courtyard',
    description: 'Residential quad and shuttle stop',
    gridX: 74,
    gridY: 82,
    latitude: null,
    longitude: null,
    isVerifiedCoordinate: false,
    googleMapsQuery: '',
    isActive: true,
  },
]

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

export function sanitizeItemCoordinatesForViewer(row, viewer) {
  if (!viewer?.id) {
    return {
      coordinates: null,
      latitude: null,
      longitude: null,
    }
  }
  return {
    coordinates:
      row.coord_x !== null && row.coord_y !== null
        ? { x: Number(row.coord_x), y: Number(row.coord_y) }
        : null,
    latitude:
      row.latitude !== undefined && row.latitude !== null
        ? Number(row.latitude)
        : null,
    longitude:
      row.longitude !== undefined && row.longitude !== null
        ? Number(row.longitude)
        : null,
  }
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

  const [{ data: profiles }, { data: images }, { data: questions }] = await Promise.all([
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
  ])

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
        locationId: row.location_id || null,
        ...sanitizeItemCoordinatesForViewer(row, viewer),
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

export async function getCampusLocations() {
  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return {
      configured: false,
      locations: FALLBACK_CAMPUS_LOCATIONS,
    }
  }

  const { data, error } = await supabase
    .from('campus_locations')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error || !data?.length) {
    return {
      configured: !error,
      locations: FALLBACK_CAMPUS_LOCATIONS,
    }
  }

  return {
    configured: true,
    locations: data.map((loc) => ({
      id: loc.id,
      shortCode: loc.short_code,
      name: loc.name,
      description: loc.description,
      gridX: Number(loc.grid_x),
      gridY: Number(loc.grid_y),
      latitude:
        loc.latitude !== undefined && loc.latitude !== null ? Number(loc.latitude) : null,
      longitude:
        loc.longitude !== undefined && loc.longitude !== null ? Number(loc.longitude) : null,
      isVerifiedCoordinate: Boolean(loc.is_verified_coordinate),
      googleMapsQuery: loc.google_maps_query || '',
      isActive: loc.is_active !== false,
    })),
  }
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
  const items = await listItems({ type: oppositeType, status: 'open', limit: 40 })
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

  let locationId = null
  let coordX = parseCoord(body.coordX)
  let coordY = parseCoord(body.coordY)
  let { latitude, longitude } = parseGeoPair(body.latitude, body.longitude)

  if (building) {
    const { data: loc } = await supabase
      .from('campus_locations')
      .select('*')
      .ilike('name', building)
      .maybeSingle()

    if (loc) {
      locationId = loc.id
      if (coordX === null) coordX = Number(loc.grid_x)
      if (coordY === null) coordY = Number(loc.grid_y)
      if (latitude === null && loc.latitude !== undefined && loc.latitude !== null) {
        latitude = Number(loc.latitude)
      }
      if (longitude === null && loc.longitude !== undefined && loc.longitude !== null) {
        longitude = Number(loc.longitude)
      }
    }
  }

  const basePayload = {
    reporter_id: user.id,
    location_id: locationId,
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

  const insertPayload =
    latitude !== null && longitude !== null
      ? { ...basePayload, latitude, longitude }
      : basePayload

  let { data: createdRow, error: insertError } = await supabase
    .from(tableForType(type))
    .insert(insertPayload)
    .select()
    .single()

  if (insertError && isMissingGeoColumnError(insertError)) {
    const retry = await supabase
      .from(tableForType(type))
      .insert(basePayload)
      .select()
      .single()
    createdRow = retry.data
    insertError = retry.error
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
  let geoUpdates = { ...allowedUpdates }
  if (hasGeoInput) {
    const { latitude: parsedLat, longitude: parsedLng } = parseGeoPair(
      updates.latitude,
      updates.longitude,
    )
    geoUpdates = {
      ...allowedUpdates,
      latitude: parsedLat,
      longitude: parsedLng,
    }
  }

  const table = tableForType(existing.type)
  let { error } = await supabase.from(table).update(geoUpdates).eq('id', id)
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
