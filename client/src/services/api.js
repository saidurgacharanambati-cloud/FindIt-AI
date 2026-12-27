import axios from 'axios'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

let getTokenFn = null

export function setAuthTokenProvider(provider) {
  getTokenFn = provider
}

apiClient.interceptors.request.use(async (config) => {
  if (getTokenFn) {
    try {
      const token = await getTokenFn()
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {
      // Proceed without auth header if session lookup fails
    }
  }
  return config
})

export async function fetchHealth() {
  const { data } = await apiClient.get('/health')
  return data
}

export async function fetchCurrentProfile() {
  const { data } = await apiClient.get('/auth/me')
  return data.profile
}

export async function updateCurrentProfile(payload) {
  const { data } = await apiClient.patch('/auth/me', payload)
  return data
}

export async function fetchLocations() {
  const { data } = await apiClient.get('/items/locations')
  return data.locations || []
}

export async function fetchStats() {
  const { data } = await apiClient.get('/items/stats')
  return data.stats
}

export async function fetchItems(params = {}) {
  const { data } = await apiClient.get('/items', { params })
  return data.items || []
}

export async function fetchItemById(id) {
  const { data } = await apiClient.get(`/items/${id}`)
  return data.item
}

export async function createItem(formData) {
  const { data } = await apiClient.post('/items', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function updateItem(id, payload) {
  const { data } = await apiClient.patch(`/items/${id}`, payload)
  return data.item
}

export async function deleteItem(id) {
  const { data } = await apiClient.delete(`/items/${id}`)
  return data
}

export async function analyzeItemWithAI(formData) {
  const { data } = await apiClient.post('/ai/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data.analysis
}

export async function fetchAiMatches(itemId) {
  const { data } = await apiClient.post(`/ai/match/${itemId}`)
  return data
}

export async function fetchMyAiMatches() {
  const { data } = await apiClient.get('/ai/matches')
  return data.matches || []
}

export async function verifyClaimWithAI(claimId) {
  const { data } = await apiClient.post(`/ai/verify-claim/${claimId}`)
  return data.assessment
}

export async function fetchClaims() {
  const { data } = await apiClient.get('/claims')
  return data
}

export async function submitClaim(payload) {
  const { data } = await apiClient.post('/claims', payload)
  return data.claim
}

export async function reviewClaim(id, payload) {
  const { data } = await apiClient.patch(`/claims/${id}`, payload)
  return data.claim
}

export async function fetchNotifications() {
  const { data } = await apiClient.get('/notifications')
  return data.notifications || []
}

export async function markNotificationRead(id) {
  const { data } = await apiClient.patch(`/notifications/${id}/read`)
  return data
}

export async function markAllNotificationsRead() {
  const { data } = await apiClient.patch('/notifications/read-all')
  return data
}

export async function fetchAdminOverview() {
  const { data } = await apiClient.get('/admin/overview')
  return data
}

export async function updateAdminUserRole(userId, role) {
  const { data } = await apiClient.patch(`/admin/users/${userId}/role`, { role })
  return data.user
}

export async function createAdminLocation(payload) {
  const { data } = await apiClient.post('/admin/locations', payload)
  return data
}

export async function updateAdminLocation(id, payload) {
  const { data } = await apiClient.patch(`/admin/locations/${id}`, payload)
  return data
}

export default apiClient
