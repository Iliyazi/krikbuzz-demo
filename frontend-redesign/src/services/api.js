
import axios from 'axios'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '')
const SOCKET_BASE_URL = (
  import.meta.env.VITE_WS_BASE_URL || API_BASE_URL.replace(/^http/, 'ws')
).replace(/\/+$/, '')

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('krikbuzz_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

// Authentication
export const signup = (data) => api.post('/api/auth/signup', data)
export const login = (data) => api.post('/api/auth/login', data)
export const getCurrentUser = () => api.get('/api/auth/me')

// Matches
export const getMatches = () => api.get('/api/matches/')
export const getMatchHistory = (matchId) =>
  api.get(`/api/matches/${matchId}/history`)
export const getScoreboard = (matchId) =>
  api.get(`/api/matches/${matchId}/scoreboard`)

export const getMatchBalls = (matchId, since = 0) =>
  api.get(`/api/matches/${matchId}/balls`, { params: { since } })

// Predictions
export const getPredictionStatus = (matchId) =>
  api.get(`/api/matches/${matchId}/predictions/status`)

export const submitPrediction = (matchId, data) =>
  api.post(`/api/matches/${matchId}/predictions`, data)

export const getLeaderboard = (matchId) =>
  api.get(`/api/matches/${matchId}/leaderboard`)

// Fan chat
export const sendChatMessage = (matchId, text) =>
  api.post(`/api/matches/${matchId}/chat`, { text })

export const getChatMessages = (matchId) =>
  api.get(`/api/matches/${matchId}/chat`)

// Ask Match
export const askMatchQuestion = (matchId, question) =>
  api.post(`/api/matches/${matchId}/ask`, { question })

// Innings summary
export const getInningsSummary = (matchId, innings) =>
  api.get(`/api/matches/${matchId}/innings/${innings}/summary`)

// WebSocket
export function createMatchSocket(matchId, since = 0) {
  return new WebSocket(
    `${SOCKET_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`
  )
}
// Device notifications
export const getVapidPublicKey = () =>
  api.get('/api/notifications/public-key')

export const subscribeToPush = (subscription) =>
  api.post('/api/notifications/subscribe', subscription)

export const unsubscribeFromPush = (subscription) =>
  api.delete('/api/notifications/unsubscribe', {
    data: subscription,
  })
export default api
