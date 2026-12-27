
import { useState, useEffect, useRef } from 'react'
import {
  Activity, ArrowRight, Bell, CalendarDays, ChevronDown,
  CircleHelp, Clock3, Flame, Home, MessageCircle, Radio,
  Search, Send, Shield, Sparkles, Target, Trophy, Users, Zap,
  X, LogOut, User,
} from 'lucide-react'

import {
  getMatches,
  getScoreboard,
  getMatchBalls,
  getMatchHistory,
  createMatchSocket,
  getChatMessages,
  sendChatMessage,
  askMatchQuestion,
  submitPrediction,
  getPredictionStatus,
  getLeaderboard,
  login,
  signup,
    getCurrentUser,
  getVapidPublicKey,
  subscribeToPush,
  unsubscribeFromPush,
} from './services/api'

import './App.css'

const navigation = [
  { name: 'Dashboard', icon: Home },
  { name: 'Live Matches', icon: Radio },
  { name: 'Predictions', icon: Target },
  { name: 'Leaderboard', icon: Trophy },
]

function getList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.matches)) return data.matches
  if (Array.isArray(data?.messages)) return data.messages
  if (Array.isArray(data?.balls)) return data.balls
  if (Array.isArray(data?.value)) return data.value
  return []
}

function formatRuns(ball) {
  if (ball.is_wicket) return 'W'
  if (ball.total_runs === 0) return '0'
  return String(ball.total_runs)
}

function getDeliveryType(ball) {
  if (ball.is_wicket) return 'normal'
  if (ball.total_runs === 4) return 'four'
  if (ball.total_runs === 6) return 'six'
  return 'normal'
}

function App() {
  function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4)

  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  const rawData = window.atob(base64)

  return Uint8Array.from(
    [...rawData].map((char) => char.charCodeAt(0))
  )
}
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [activeTab, setActiveTab] = useState('Commentary')

  const [matches, setMatches] = useState([])
  const [matchId, setMatchId] = useState('demo')
  const [scoreboard, setScoreboard] = useState(null)
  const [matchHistory, setMatchHistory] = useState([])
const [historyLoading, setHistoryLoading] = useState(false)
  // Identifies the match whose initial data has finished loading.
  const [loadedMatchId, setLoadedMatchId] = useState(null)

  const [balls, setBalls] = useState([])
  const [chatMessages, setChatMessages] = useState([])

  const [question, setQuestion] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [predictionLoading, setPredictionLoading] = useState(false)
  const [selectedPrediction, setSelectedPrediction] = useState('')
  const [notice, setNotice] = useState('')
  const [wicketAlert, setWicketAlert] = useState(null)
    // --------------------------------------------------
  // LOAD COMPLETED MATCH HISTORY
  // --------------------------------------------------
  // --------------------------------------------------
  // LOAD AND AUTO-REFRESH COMPLETED MATCH HISTORY
  // --------------------------------------------------

  useEffect(() => {
    if (!matchId) return

    let cancelled = false
    let firstLoad = true

    async function loadMatchHistory() {
      if (firstLoad) {
        setHistoryLoading(true)
      }

      try {
        const response = await getMatchHistory(matchId)

        if (!cancelled) {
          setMatchHistory(response.data.history || [])
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            'Could not refresh match history:',
            error
          )
        }
      } finally {
        if (!cancelled && firstLoad) {
          setHistoryLoading(false)
          firstLoad = false
        }
      }
    }

    loadMatchHistory()

    const historyInterval = setInterval(
      loadMatchHistory,
      5000
    )

    return () => {
      cancelled = true
      clearInterval(historyInterval)
    }
  }, [matchId])

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState([])
  const [leaderboardLoading, setLeaderboardLoading] = useState(false)
  const [leaderboardError, setLeaderboardError] = useState('')

  // Authentication state
  const [currentUser, setCurrentUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [pushEnabled, setPushEnabled] = useState(false)
const [pushLoading, setPushLoading] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')

  // WebSocket and sequence tracking
  const socketRef = useRef(null)
  const lastSeqRef = useRef(0)
  const scoreRequestRef = useRef(0)
  const currentCycleRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  useEffect(() => {
  if (!wicketAlert) return

  const timer = setTimeout(() => {
    setWicketAlert(null)
  }, 5000)

  return () => clearTimeout(timer)
}, [wicketAlert])
  // --------------------------------------------------
  // RESTORE LOGIN SESSION
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false

    async function restoreSession() {
      const token = localStorage.getItem('krikbuzz_token')

      if (!token) {
        if (!cancelled) {
          setAuthChecking(false)
        }
        return
      }

      try {
        const response = await getCurrentUser()

        if (!cancelled) {
          setCurrentUser(response.data)
        }
      } catch (error) {
        if (!cancelled) {
          localStorage.removeItem('krikbuzz_token')
          setCurrentUser(null)
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false)
        }
      }
    }

    restoreSession()

    return () => {
      cancelled = true
    }
  }, [])

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  function openAuth(mode = 'login') {
    setAuthMode(mode)
    setAuthError('')
    setAuthOpen(true)
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()

    if (authLoading) return

    setAuthLoading(true)
    setAuthError('')

    try {
      const payload = authMode === 'signup'
        ? {
            name: authName.trim(),
            email: authEmail.trim(),
            password: authPassword,
          }
        : {
            email: authEmail.trim(),
            password: authPassword,
          }

      const response = authMode === 'signup'
        ? await signup(payload)
        : await login(payload)

      const { token, user } = response.data

      if (!token || !user) {
        throw new Error(
          'The server returned an incomplete login response.'
        )
      }

      localStorage.setItem('krikbuzz_token', token)

      setCurrentUser(user)
      setAuthOpen(false)
      setAuthName('')
      setAuthEmail('')
      setAuthPassword('')

      setNotice(
        `Welcome${user.name ? `, ${user.name}` : ''}! You are signed in.`
      )
    } catch (error) {
      setAuthError(
        error.response?.data?.detail ||
        error.message ||
        'Authentication failed. Please try again.'
      )
    } finally {
      setAuthLoading(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem('krikbuzz_token')

    setCurrentUser(null)
    setSelectedPrediction('')
    setNotice('You have been signed out.')
  }
    async function handlePushNotifications() {
    if (pushLoading) return

    if (!currentUser) {
      openAuth('login')
      setNotice('Please sign in to enable device notifications.')
      return
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setNotice('Push notifications are not supported by this browser.')
      return
    }

    setPushLoading(true)

    try {
      const permission = await Notification.requestPermission()

      if (permission !== 'granted') {
        setNotice('Notification permission was not granted.')
        return
      }

      const registration = await navigator.serviceWorker.ready
      let subscription = await registration.pushManager.getSubscription()

      if (!subscription) {
        const keyResponse = await getVapidPublicKey()
        const publicKey = keyResponse.data.publicKey

        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        })
      }

      await subscribeToPush(subscription.toJSON())

      setPushEnabled(true)
      setNotice('Device notifications enabled successfully!')
    } catch (error) {
      console.error('Push notification error:', error)
      setNotice(
        error.response?.data?.detail ||
        error.message ||
        'Could not enable device notifications.'
      )
    } finally {
      setPushLoading(false)
    }
  }
    async function handleDisablePushNotifications() {
    if (pushLoading) return

    setPushLoading(true)

    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()

      if (subscription) {
        await unsubscribeFromPush(subscription.toJSON())
        await subscription.unsubscribe()
      }

      setPushEnabled(false)
      setNotice('Device notifications disabled.')
    } catch (error) {
      console.error('Disable push notification error:', error)
      setNotice('Could not disable device notifications.')
    } finally {
      setPushLoading(false)
    }
  }
  // --------------------------------------------------
  // LOAD AVAILABLE MATCHES
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false

    async function loadMatches() {
      try {
        const response = await getMatches()

        if (cancelled) return

        const list = getList(response.data)

        setMatches(list)

        if (list.length > 0) {
          const demoMatch = list.find(
            (match) => String(match.id) === 'demo'
          )

          const liveMatch = list.find(
            (match) => match.status === 'live'
          )

          const selectedMatch = demoMatch || liveMatch || list[0]

          setMatchId(String(selectedMatch.id))
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Could not load matches:', error)

          setNotice(
            'Unable to load matches. Check the backend server.'
          )
        }
      }
    }

    loadMatches()

    return () => {
      cancelled = true
    }
  }, [])

  // --------------------------------------------------
  // LOAD INITIAL MATCH DATA
  // --------------------------------------------------

  useEffect(() => {
    if (!matchId) return

    let cancelled = false

    // Do not allow the WebSocket to start with old match data.
    setLoadedMatchId(null)

    // Reset sequence tracking while the selected match loads.
    lastSeqRef.current = 0
    currentCycleRef.current = null
    scoreRequestRef.current += 1

    async function loadMatchData() {
      try {
        const [
          scoreResponse,
          ballsResponse,
          chatResponse,
        ] = await Promise.all([
          getScoreboard(matchId),
          getMatchBalls(matchId, 0),
          getChatMessages(matchId),
        ])

        if (cancelled) return

        const loadedBalls = getList(ballsResponse.data)
        const loadedChat = getList(chatResponse.data)
        const loadedScoreboard = scoreResponse.data

        const latestSeq = loadedBalls.reduce(
          (latest, ball) => Math.max(latest, ball.seq || 0),
          0
        )

        const currentCycleId =
          loadedScoreboard?.cycle_id ?? null

        const currentCycleBalls = currentCycleId
          ? loadedBalls.filter(
              (ball) => ball.cycle_id === currentCycleId
            )
          : loadedBalls

        // Set sequence and cycle BEFORE marking the match ready.
        lastSeqRef.current = latestSeq
        currentCycleRef.current = currentCycleId

        setScoreboard(loadedScoreboard)
        setChatMessages(loadedChat)
        setBalls(currentCycleBalls)

        setNotice('')

        // This enables the WebSocket for this exact match.
        setLoadedMatchId(matchId)
      } catch (error) {
        if (!cancelled) {
          console.error('Match data loading error:', error)

          setNotice(
            'Could not load match data. Check the selected match.'
          )
        }
      }
    }

    loadMatchData()

    return () => {
      cancelled = true
    }
  }, [matchId])

  // --------------------------------------------------
  // LEADERBOARD
  // --------------------------------------------------

  useEffect(() => {
    if (activeNav !== 'Leaderboard' || !matchId) return

    let cancelled = false

    async function loadLeaderboard() {
      setLeaderboardLoading(true)
      setLeaderboardError('')

      try {
        const response = await getLeaderboard(matchId)

        if (cancelled) return

        const data = response.data

        const entries = Array.isArray(data)
          ? data
          : Array.isArray(data?.leaderboard)
            ? data.leaderboard
            : []

        setLeaderboard(entries)
      } catch (error) {
        if (!cancelled) {
          console.error('Leaderboard loading failed:', error)

          setLeaderboardError(
            error.response?.data?.detail ||
            'Unable to load leaderboard. Please try again.'
          )
        }
      } finally {
        if (!cancelled) {
          setLeaderboardLoading(false)
        }
      }
    }

    loadLeaderboard()

    return () => {
      cancelled = true
    }
  }, [activeNav, matchId])

  // --------------------------------------------------
  // WEBSOCKET: LIVE BALLS, COMMENTARY AND CHAT
  // --------------------------------------------------

  useEffect(() => {
    // Wait until initial history for this match is loaded.
    if (!matchId || loadedMatchId !== matchId) return

    let stopped = false
    let reconnectDelay = 2000

    function connectSocket() {
      if (stopped) return

      const socket = createMatchSocket(
        matchId,
        lastSeqRef.current
      )

      socketRef.current = socket

      socket.onopen = () => {
        if (stopped) return

        reconnectDelay = 2000

        console.log(
          'Connected to Krikbuzz Live:',
          matchId,
          'Starting sequence:',
          lastSeqRef.current
        )
      }

      socket.onmessage = (event) => {
        if (stopped) return

        try {
          const data = JSON.parse(event.data)

          // ------------------------------------------
          // NEW BALL
          // ------------------------------------------

          if (data.type === 'ball') {
            const incomingSeq = Number(data.seq || 0)

            // Ignore duplicate or already processed balls.
            if (
              !incomingSeq ||
              incomingSeq <= lastSeqRef.current
            ) {
              return
            }

            lastSeqRef.current = incomingSeq
            if (data.is_wicket) {
  setWicketAlert({
    seq: incomingSeq,
    batter: data.batter || 'Batter',
    dismissal: data.dismissal_type || 'Wicket',
    commentary: data.commentary || 'A wicket has fallen!',
  })
}
            const requestId = ++scoreRequestRef.current

            getScoreboard(matchId)
              .then(async (response) => {
                if (stopped) return

                // Ignore outdated scoreboard responses.
                if (
                  requestId !== scoreRequestRef.current
                ) {
                  return
                }

                const updatedScoreboard = response.data

                const updatedCycleId =
                  updatedScoreboard?.cycle_id ?? null

                setScoreboard(updatedScoreboard)

                // ----------------------------------
                // NEW MATCH CYCLE
                // ----------------------------------

                if (
                  updatedCycleId &&
                  updatedCycleId !== currentCycleRef.current
                ) {
                  currentCycleRef.current = updatedCycleId

                  const ballsResponse = await getMatchBalls(
                    matchId,
                    0
                  )

                  if (stopped) return

                  const allBalls = getList(
                    ballsResponse.data
                  )

                  const cycleBalls = allBalls.filter(
                    (ball) =>
                      ball.cycle_id === updatedCycleId
                  )

                  setBalls(cycleBalls)
                  getMatchHistory(matchId)
  .then((historyResponse) => {
    if (!stopped) {
      setMatchHistory(
        historyResponse.data.history || []
      )
    }
  })
  .catch((error) => {
    console.error(
      'Could not refresh match history:',
      error
    )
  })
                  const latestSeq = allBalls.reduce(
                    (latest, ball) =>
                      Math.max(latest, ball.seq || 0),
                    0
                  )

                  lastSeqRef.current = latestSeq

                  return
                }

                // Ignore a ball belonging to an old cycle.
                if (
                  updatedCycleId &&
                  data.cycle_id !== updatedCycleId
                ) {
                  return
                }

                setBalls((previous) => {
                  if (
                    previous.some(
                      (ball) => ball.seq === data.seq
                    )
                  ) {
                    return previous
                  }

                  return [...previous, data].sort(
                    (a, b) => a.seq - b.seq
                  )
                })
              })
              .catch((error) => {
                if (!stopped) {
                  console.error(
                    'Score refresh failed:',
                    error
                  )
                }
              })
          }

          // ------------------------------------------
          // COMMENTARY UPDATE
          // ------------------------------------------

          if (data.type === 'commentary') {
            setBalls((previous) =>
              previous.map((ball) =>
                ball.seq === data.seq
                  ? {
                      ...ball,
                      commentary: data.commentary,
                    }
                  : ball
              )
            )
          }

          // ------------------------------------------
          // FAN CHAT UPDATE
          // ------------------------------------------

          if (data.type === 'chat') {
            setChatMessages((previous) => {
              if (
                previous.some(
                  (message) => message.id === data.id
                )
              ) {
                return previous
              }

              return [...previous, data]
            })
          }
        } catch (error) {
          console.error(
            'Invalid WebSocket message:',
            error
          )
        }
      }

      socket.onerror = () => {
        if (!stopped) {
          socket.close()
        }
      }

      socket.onclose = () => {
        if (stopped) return

        reconnectTimerRef.current = setTimeout(() => {
          reconnectDelay = Math.min(
            reconnectDelay * 2,
            15000
          )

          connectSocket()
        }, reconnectDelay)
      }
    }

    connectSocket()

    return () => {
      stopped = true

      clearTimeout(reconnectTimerRef.current)

      if (socketRef.current) {
        socketRef.current.close()
        socketRef.current = null
      }
    }
  }, [matchId, loadedMatchId])

  // --------------------------------------------------
  // ASK MATCH
  // --------------------------------------------------

  async function handleAskQuestion(text = question) {
    if (!text.trim() || aiLoading) return

    setAiLoading(true)
    setAiAnswer('')

    try {
      const response = await askMatchQuestion(
        matchId,
        text.trim()
      )

      const data = response.data

      setAiAnswer(
        data.answer ||
        data.response ||
        data.message ||
        JSON.stringify(data)
      )
    } catch (error) {
      const detail = error.response?.data?.detail

      setAiAnswer(
        typeof detail === 'string'
          ? detail
          : 'Unable to get an AI response right now. Please try again later.'
      )
    } finally {
      setAiLoading(false)
      setQuestion('')
    }
  }

  // --------------------------------------------------
  // FAN CHAT
  // --------------------------------------------------

  async function handleSendChat() {
    const message = chatInput.trim()

    if (!message || chatLoading) return

    if (!currentUser) {
      openAuth('login')
      setNotice(
        'Please sign in to send a chat message.'
      )
      return
    }

    setChatLoading(true)

    try {
      const response = await sendChatMessage(
        matchId,
        message
      )

      const data = response.data

      if (data?.id) {
        setChatMessages((previous) => {
          if (
            previous.some(
              (item) => item.id === data.id
            )
          ) {
            return previous
          }

          return [...previous, data]
        })
      } else {
        const history = await getChatMessages(matchId)

        setChatMessages(getList(history.data))
      }

      setChatInput('')
      setNotice('')
    } catch (error) {
      const detail = error.response?.data?.detail

      setNotice(
        typeof detail === 'string'
          ? detail
          : 'Chat failed. Please check your account and try again.'
      )
    } finally {
      setChatLoading(false)
    }
  }

  // --------------------------------------------------
  // PREDICTIONS
  // --------------------------------------------------

  async function handlePrediction(bucket) {
    if (predictionLoading) return

    if (!currentUser) {
      openAuth('login')

      setNotice(
        'Please sign in with a fan account to make predictions.'
      )

      return
    }

    setPredictionLoading(true)
    setSelectedPrediction(bucket)

    setNotice(
      'Checking the current prediction window...'
    )

    try {
      const statusResponse =
        await getPredictionStatus(matchId)

      const predictionStatus = statusResponse.data

      if (!predictionStatus.open) {
        throw new Error(
          predictionStatus.message ||
          'Predictions are currently closed.'
        )
      }

      const nextOver = predictionStatus.over
      const currentInnings = predictionStatus.innings

      if (!nextOver || !currentInnings) {
        throw new Error(
          'The backend returned an invalid prediction window.'
        )
      }

      const response = await submitPrediction(
        matchId,
        {
          innings: currentInnings,
          over: nextOver,
          bucket,
        }
      )

      const confirmedOver =
        response.data?.over ?? nextOver

      setNotice(
        `Prediction submitted successfully for over ${confirmedOver}!`
      )
    } catch (error) {
      const detail =
        error.response?.data?.detail ||
        error.message

      setNotice(
        typeof detail === 'string'
          ? detail
          : 'Prediction failed. Please try again.'
      )

      setSelectedPrediction('')
    } finally {
      setPredictionLoading(false)
    }
  }

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  function handleNavigation(name) {
    setActiveNav(name)

    const sectionIds = {
      Dashboard: 'dashboard-top',
      'Live Matches': 'match-card',
      Predictions: 'prediction-panel',
      Leaderboard: 'leaderboard-panel',
    }

    const target = document.getElementById(
      sectionIds[name]
    )

    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    }
  }

  // --------------------------------------------------
  // DERIVED MATCH DATA
  // --------------------------------------------------

  const recentBalls = [...balls].slice(-6)

  const deliveries = [...balls]
    .slice(-12)
    .reverse()
    .map((ball) => ({
      key: ball.seq,
      over: `${ball.over}.${ball.ball}`,
      runs: formatRuns(ball),
      type: getDeliveryType(ball),
      text: ball.commentary || (
        ball.is_wicket
          ? 'Wicket!'
          : `${ball.total_runs} run${ball.total_runs === 1 ? '' : 's'}`
      ),
    }))

  const batterStats = {}

  balls.forEach((ball) => {
    const name = ball.batter || 'Unknown'

    if (!batterStats[name]) {
      batterStats[name] = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
      }
    }

    const batter = batterStats[name]

    batter.runs += ball.runs_batter || 0

    if (ball.is_legal || !ball.extras) {
      batter.balls += 1
    }

    if (ball.runs_batter === 4) {
      batter.fours += 1
    }

    if (ball.runs_batter === 6) {
      batter.sixes += 1
    }
  })

  const scorecardBatters = Object.values(batterStats)

  const runs = scoreboard?.runs ?? 0
  const wickets = scoreboard?.wickets ?? 0
  const overs = scoreboard?.overs ?? '0.0'
  const runRate = scoreboard?.run_rate ?? 0
  const team = scoreboard?.team || 'India'
  const opponent = scoreboard?.opponent || 'Australia'
  const innings = scoreboard?.innings || 1
  const isLive = scoreboard?.status === 'live'

  // --------------------------------------------------
  // AUTHENTICATION LOADING SCREEN
  // --------------------------------------------------

  if (authChecking) {
    return (
      <div className="app-loading">
        <div className="loading-spinner"></div>
        <p>Restoring your session...</p>
      </div>
    )
  }

  // --------------------------------------------------
  // MAIN APPLICATION
  // --------------------------------------------------

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#">
          <span className="brand-icon">
            <Activity size={23} />
          </span>

          <span>
            KRIK<span className="brand-green">BUZZ</span>
          </span>

          <span className="brand-live">LIVE</span>
        </a>

        <div className="sidebar-label">MENU</div>

        <nav className="side-nav">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${
                activeNav === name ? 'active' : ''
              }`}
              onClick={() => handleNavigation(name)}
            >
              <Icon size={19} />

              <span>{name}</span>

              {name === 'Live Matches' && (
                <span className="nav-live-dot" />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-label competition-label">
          COMPETITIONS
        </div>

        <button className="competition-item">
          <span className="competition-flag">🏆</span>
          <span>International Cricket</span>
        </button>

        <button className="competition-item">
          <span className="competition-flag">🏏</span>
          <span>Domestic League</span>
        </button>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <Sparkles size={20} />

            <h3>Cricket, powered by AI.</h3>

            <p>
              Get smarter match insights with Krikbuzz Live.
            </p>

            <button
              onClick={() => handleNavigation('Predictions')}
            >
              Explore features <ArrowRight size={15} />
            </button>
          </div>

          <button
            className="profile-button"
            onClick={() =>
              currentUser
                ? handleLogout()
                : openAuth('login')
            }
            title={
              currentUser
                ? 'Click to sign out'
                : 'Sign in'
            }
          >
            <span className="avatar">
              {(currentUser?.name || 'F')
                .charAt(0)
                .toUpperCase()}
            </span>

            <span className="profile-details">
              <strong>
                {currentUser?.name || 'Guest Fan'}
              </strong>

              <small>
                {currentUser
                  ? 'Click to sign out'
                  : 'Welcome to Krikbuzz'}
              </small>
            </span>

            {currentUser
              ? <LogOut size={16} />
              : <ChevronDown size={16} />}
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activeNav}</strong>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />

              <input
                placeholder="Search matches..."
                onChange={(event) => {
                  const value =
                    event.target.value.toLowerCase()

                  const found = matches.find((match) =>
                    `${match.team_a} ${match.team_b} ${match.id}`
                      .toLowerCase()
                      .includes(value)
                  )

                  if (found && value) {
                    setMatchId(String(found.id))
                  }
                }}
              />

              <kbd>Ctrl K</kbd>
            </div>

                        {currentUser && (
              <button
                className="icon-button"
                onClick={
                  pushEnabled
                    ? handleDisablePushNotifications
                    : handlePushNotifications
                }
                disabled={pushLoading}
                title={
                  pushEnabled
                    ? 'Disable device notifications'
                    : 'Enable device notifications'
                }
                aria-label={
                  pushEnabled
                    ? 'Disable device notifications'
                    : 'Enable device notifications'
                }
              >
                <Bell size={19} />
                <span className="notification-dot" />
                {pushLoading
                  ? 'Please wait...'
                  : pushEnabled
                    ? 'Enabled'
                    : 'Enable alerts'}
              </button>
            )}

            {currentUser ? (
              <button
                className="login-button"
                onClick={handleLogout}
              >
                Sign out <LogOut size={15} />
              </button>
            ) : (
              <button
                className="login-button"
                onClick={() => openAuth('login')}
              >
                Sign in <ArrowRight size={15} />
              </button>
            )}
          </div>
        </header>

        <div
          className="dashboard-content"
          id="dashboard-top"
        >
          <section className="welcome-row">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" />
                THE HOME OF LIVE CRICKET
              </div>

              <h1>
                Cricket never <span>sleeps.</span>
              </h1>

              <p className="welcome-subtitle">
                Every ball. Every moment. Every insight — all in one place.
              </p>
            </div>

            <div className="date-chip">
              <CalendarDays size={16} />
              <span>LIVE MATCH CENTRE</span>
            </div>
          </section>

          <section className="section-heading">
            <div>
              <div className="section-kicker">
                <Radio size={15} /> LIVE NOW
              </div>

              <h2>Featured match</h2>
            </div>

            <button
              className="text-link"
              onClick={() => handleNavigation('Live Matches')}
            >
              All matches <ArrowRight size={16} />
            </button>
          </section>

          <section
            className="match-card"
            id="match-card"
          >
            <div className="match-card-top">
              <div className="series-info">
                <span className="series-icon">🏆</span>
                <span>INTERNATIONAL T20 SERIES</span>
                <span className="series-separator">•</span>
                <span>MATCH CENTRE</span>
              </div>

              <span className="live-pill">
                <span />
                {isLive ? 'LIVE' : 'COMPLETED'}
              </span>
            </div>

            <div className="match-main">
              <div className="team-block">
                <div className="team-flag india-flag">
  {team === 'India'
    ? '\u{1F1EE}\u{1F1F3}'
    : team === 'Australia'
      ? '\u{1F1E6}\u{1F1FA}'
      : '\u{1F3CF}'}
</div>

                <div>
                  <h3>{team}</h3>
                  <p>{team.slice(0, 3).toUpperCase()}</p>
                </div>
              </div>

              <div className="score-block">
                <div className="score-line">
                  <strong>
                    {scoreboard
                      ? `${runs}/${wickets}`
                      : '—'}
                  </strong>

                  <span className="score-overs">
                    ({overs} Overs)
                  </span>
                </div>

                <div className="innings-status">
                  {team.toUpperCase()} BATTING · {innings}
                  {innings === 1 ? 'ST' : 'ND'} INNINGS
                </div>

                <div className="score-progress">
                  <span
                    style={{
                      width: `${
                        Math.min(
                          (Number(overs) / 20) * 100,
                          100
                        )
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="team-block team-right">
                <div>
                  <h3>{opponent}</h3>
                  <p>
                    {opponent.slice(0, 3).toUpperCase()}
                  </p>
                </div>

                <div className="team-flag australia-flag">
  {opponent === 'India'
    ? '\u{1F1EE}\u{1F1F3}'
    : opponent === 'Australia'
      ? '\u{1F1E6}\u{1F1FA}'
      : '\u{1F3CF}'}
</div>
              </div>
            </div>
                        {/* CURRENT BATTERS */}

            <div className="batters-section">
              <div className="batters-heading">
                <span>AT THE CREASE</span>
                <span>NOW BATTING</span>
              </div>

              <div className="batters-grid">
                {[
                  {
                    name: scoreboard?.striker,
                    role: 'STRIKER',
                    active: true,
                  },
                  {
                    name: scoreboard?.non_striker,
                    role: 'NON-STRIKER',
                    active: false,
                  },
                ].map((batter, index) => (
                  <div
                    className="batter-card"
                    key={index}
                  >
                    <div className="batter-avatar">
                      <div className="batter-jersey">
                        <Users size={25} />
                      </div>
                    </div>

                    <div className="batter-info">
                      <span className="batter-role">
                        {batter.role}
                      </span>

                      <strong>
                        {batter.name || 'Waiting...'}
                      </strong>

                      <span className="batter-status">
                        {batter.active
                          ? 'On strike'
                          : 'At non-striker end'}
                      </span>
                    </div>

                    {batter.active && (
                      <span className="striker-indicator">
                        <Zap size={14} />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="match-stats">
              <div>
                <span>Run rate</span>
                <strong>
                  {Number(runRate).toFixed(2)}
                </strong>
              </div>

              <div>
                <span>Last 6 balls</span>
                <strong>
                  {recentBalls.length
                    ? recentBalls.map(formatRuns).join(' ')
                    : '—'}
                </strong>
              </div>

              <div>
                <span>Target</span>
                <strong>
                  {scoreboard?.target ?? '—'}
                </strong>
              </div>

              <div>
                <span>Match status</span>
                <strong>
                  {scoreboard?.status || 'Loading'}
                </strong>
              </div>
            </div>

            <div className="match-card-footer">
              <span>
                <Clock3 size={15} />
                {scoreboard
                  ? `Match ID: ${matchId}`
                  : 'Loading match data...'}
              </span>

              <button
                onClick={() => setActiveTab('Scorecard')}
              >
                Full scorecard <ArrowRight size={15} />
              </button>
            </div>
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-top">
                <span>Current run rate</span>
                <Activity size={17} />
              </div>

              <strong>
                {Number(runRate).toFixed(2)}
              </strong>

              <small className="positive">
                Live scoring rate
              </small>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Last 6 balls</span>
                <Zap size={17} />
              </div>

              <strong>
                {recentBalls.length
                  ? recentBalls.map(formatRuns).join(' ')
                  : '—'}
              </strong>

              <small>Latest deliveries</small>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Match momentum</span>
                <Flame size={17} />
              </div>

              <strong className="momentum-value">
                {isLive ? 'LIVE' : '—'}
              </strong>

              <small className="positive">
                Based on current match status
              </small>
            </div>
          </section>

          {wicketAlert && (
  <div
    className="wicket-alert"
    role="alert"
    key={wicketAlert.seq}
  >
    <div className="wicket-alert-icon">🏏</div>

    <div className="wicket-alert-content">
      <strong>WICKET!</strong>
      <span>{wicketAlert.batter} is out</span>
      <small>{wicketAlert.commentary}</small>
    </div>

    <button
      type="button"
      onClick={() => setWicketAlert(null)}
      aria-label="Dismiss wicket alert"
    >
      ×
    </button>
  </div>
)}

{notice && (
  <div className="panel-footer">
    {notice}
  </div>
)}

          <div className="content-grid">
            {/* MATCH CENTRE */}
            <section className="panel commentary-panel">
              <div className="panel-header">
                <div>
                  <h2>Match centre</h2>
                  <p>
                    Follow every delivery as it happens.
                  </p>
                </div>

                <span className="demo-tag">
                  LIVE DATA
                </span>
              </div>

              <div className="tabs">
  {['Commentary', 'Scorecard', 'Results History'].map((tab) => (
    <button
      key={tab}
      className={
        activeTab === tab
          ? 'tab active-tab'
          : 'tab'
      }
      onClick={() => setActiveTab(tab)}
    >
      {tab}
    </button>
  ))}
</div>

{activeTab === 'Commentary' ? (
  <div className="delivery-list">
    {deliveries.length ? (
      deliveries.map((delivery) => (
        <div className="delivery-item" key={delivery.key}>
          <span className="delivery-over">{delivery.over}</span>
          <span className={`delivery-runs ${delivery.type}`}>
            {delivery.runs}
          </span>
          <p>{delivery.text}</p>
        </div>
      ))
    ) : (
      <p>No ball data available yet.</p>
    )}
  </div>
) : activeTab === 'Scorecard' ? (
  <div className="scorecard-table">
    <div className="scorecard-row scorecard-head">
      <span>BATTER</span>
      <span>R</span>
      <span>B</span>
      <span>4s</span>
      <span>6s</span>
    </div>

    {scorecardBatters.length ? (
      scorecardBatters.map((batter) => (
        <div className="scorecard-row" key={batter.name}>
          <strong>{batter.name}</strong>
          <span>{batter.runs}</span>
          <span>{batter.balls}</span>
          <span>{batter.fours}</span>
          <span>{batter.sixes}</span>
        </div>
      ))
    ) : (
      <p>No batting records available.</p>
    )}
  </div>
) : (
  <div className="match-history">
    {historyLoading ? (
      <p>Loading previous results...</p>
    ) : matchHistory.length ? (
      matchHistory.slice(0, 1).map((item) => (
        <div className="history-item" key={item.cycle_id}>
          <div className="history-cycle">
            Match #{item.cycle_number}
          </div>

          <strong className="history-winner">
            {item.winner
              ? `${item.winner} won`
              : 'Match tied'}
          </strong>

          <p>{item.result || 'Result unavailable'}</p>

          <span className="history-status">COMPLETED</span>
        </div>
      ))
    ) : (
      <p>No completed match results available yet.</p>
    )}
  </div>
)}

              <div className="panel-footer">
                Live data from your Krikbuzz backend
              </div>
            </section>

            {/* ASK MATCH */}
            <section className="panel ai-panel">
              <div className="panel-header">
                <div>
                  <div className="ai-title">
                    <Sparkles size={17} />
                    AI MATCH ASSISTANT
                  </div>

                  <h2>Ask the match.</h2>

                  <p>
                    Get insights from match data.
                  </p>
                </div>

                <span className="ai-icon">
                  <CircleHelp size={21} />
                </span>
              </div>

              <div className="ai-suggestion">
                <span>TRY ASKING</span>

                <button
                  onClick={() =>
                    handleAskQuestion('Who is the top scorer?')
                  }
                >
                  Who is the top scorer? <ArrowRight size={14} />
                </button>

                <button
                  onClick={() =>
                    handleAskQuestion('What is the current run rate?')
                  }
                >
                  What is the current run rate? <ArrowRight size={14} />
                </button>
              </div>

              <div className="ai-input">
                <input
                  value={question}
                  onChange={(event) =>
                    setQuestion(event.target.value)
                  }
                  onKeyDown={(event) =>
                    event.key === 'Enter' &&
                    handleAskQuestion()
                  }
                  placeholder="Ask anything about the match..."
                />

                <button
                  onClick={() => handleAskQuestion()}
                  aria-label="Send question"
                  disabled={aiLoading}
                >
                  <Send size={17} />
                </button>
              </div>

              {aiLoading && <p>Thinking...</p>}

              {aiAnswer && <p>{aiAnswer}</p>}

              <div className="ai-disclaimer">
                <Shield size={13} />
                AI answers use available match data.
              </div>
            </section>

            {/* PREDICTIONS */}
            <section
              className="panel prediction-panel"
              id="prediction-panel"
            >
              <div className="panel-header">
                <div>
                  <div className="panel-overline">
                    <Target size={15} /> FAN ZONE
                  </div>

                  <h2>Over predictions</h2>

                  <p>
                    Predict the runs in the next over.
                  </p>
                </div>

                <span className="panel-icon">
                  <Target size={20} />
                </span>
              </div>

              <div className="prediction-options">
                {[
                  { label: '0–5 runs', value: '0-5' },
                  { label: '6–10 runs', value: '6-10' },
                  { label: '11+ runs', value: '11+' },
                ].map((option) => (
                  <button
                    key={option.value}
                    disabled={predictionLoading}
                    className={
                      selectedPrediction === option.value
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      handlePrediction(option.value)
                    }
                  >
                    {option.label} <ArrowRight size={14} />
                  </button>
                ))}
              </div>

              <div className="prediction-note">
                {currentUser
                  ? `Signed in as ${currentUser.name}. Make your prediction!`
                  : 'Predictions require a signed-in fan account.'}
              </div>
            </section>

            {/* LEADERBOARD */}
            <section
              className="panel leaderboard-panel"
              id="leaderboard-panel"
            >
              <div className="panel-header">
                <div>
                  <div className="panel-overline">
                    <Trophy size={15} /> FAN ZONE
                  </div>

                  <h2>Leaderboard</h2>

                  <p>
                    See how fans are performing in predictions.
                  </p>
                </div>

                <span className="panel-icon">
                  <Trophy size={20} />
                </span>
              </div>

              {leaderboardLoading ? (
                <p>Loading leaderboard...</p>
              ) : leaderboardError ? (
                <div className="panel-footer" role="alert">
                  {leaderboardError}

                  <button
                    className="text-link"
                    onClick={() =>
                      setActiveNav('Dashboard')
                    }
                  >
                    Return to dashboard
                  </button>
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="panel-footer">
                  No leaderboard entries yet. Make predictions to appear here!
                </div>
              ) : (
                <div className="scorecard-table">
                  <div className="scorecard-row scorecard-head">
                    <span>RANK</span>
                    <span>PLAYER</span>
                    <span>POINTS</span>
                  </div>

                  {leaderboard.map((player, index) => (
                    <div
                      className="scorecard-row"
                      key={
                        player.user_id ||
                        player.id ||
                        index
                      }
                    >
                      <strong>
                        #{player.rank ?? index + 1}
                      </strong>

                      <strong>
                        {player.name ||
                          player.username ||
                          player.email ||
                          'Fan'}
                      </strong>

                      <strong>
                        {player.points ??
                          player.total_points ??
                          0}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="panel-footer">
                Match ID: {matchId}
              </div>
            </section>

            {/* FAN CHAT */}
            <section className="panel chat-panel">
              <div className="panel-header">
                <div>
                  <div className="panel-overline">
                    <Users size={15} /> COMMUNITY
                  </div>

                  <h2>Fan chat</h2>

                  <p>Join the conversation.</p>
                </div>

                <span className="online-indicator">
                  ● Online
                </span>
              </div>

              <div className="chat-messages">
                {chatMessages.length ? (
                  chatMessages.map((item, index) => (
                    <div
                      className="chat-message"
                      key={
                        item.id ||
                        `${item.name}-${index}`
                      }
                    >
                      <span className="chat-avatar">
                        {(item.name || 'F')
                          .charAt(0)
                          .toUpperCase()}
                      </span>

                      <div>
                        <strong>
                          {item.name || 'Fan'}
                        </strong>

                        <p>
                          {item.text || item.message}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>
                    No chat messages yet. Start the conversation!
                  </p>
                )}
              </div>

              <div className="chat-input">
                <input
                  value={chatInput}
                  onChange={(event) =>
                    setChatInput(event.target.value)
                  }
                  onKeyDown={(event) =>
                    event.key === 'Enter' &&
                    handleSendChat()
                  }
                  placeholder={
                    currentUser
                      ? 'Share your thoughts...'
                      : 'Sign in to chat...'
                  }
                />

                <button
                  aria-label="Send chat message"
                  disabled={chatLoading}
                  onClick={handleSendChat}
                >
                  <Send size={16} />
                </button>
              </div>
            </section>
          </div>

          <footer className="dashboard-footer">
            <span>© 2026 Krikbuzz Live</span>

            <span>
              Built for cricket fans{' '}
              <span className="footer-heart">♥</span>
            </span>

            <span>
              <MessageCircle size={14} />
              Live cricket. Smarter insights.
            </span>
          </footer>
        </div>
      </main>

      {/* AUTHENTICATION MODAL */}
      {authOpen && (
        <div
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setAuthOpen(false)
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
            style={{
              width: '100%',
              maxWidth: '420px',
              background: '#111b19',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '16px',
              padding: '28px',
              position: 'relative',
              boxShadow: '0 20px 70px rgba(0,0,0,0.45)',
            }}
          >
            <button
              type="button"
              aria-label="Close authentication form"
              onClick={() => setAuthOpen(false)}
              style={{
                position: 'absolute',
                top: '15px',
                right: '15px',
                border: 0,
                background: 'transparent',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>

            <div style={{ marginBottom: '22px' }}>
              <div
                style={{
                  color: '#53d68a',
                  marginBottom: '10px',
                }}
              >
                <User size={25} />
              </div>

              <h2
                id="auth-title"
                style={{ margin: '0 0 7px' }}
              >
                {authMode === 'login'
                  ? 'Welcome back'
                  : 'Create your fan account'}
              </h2>

              <p
                style={{
                  color: '#aab8b2',
                  margin: 0,
                  fontSize: '14px',
                }}
              >
                {authMode === 'login'
                  ? 'Sign in to make predictions and join the chat.'
                  : 'Join Krikbuzz Live and participate in the match.'}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit}>
              {authMode === 'signup' && (
                <label
                  style={{
                    display: 'block',
                    marginBottom: '14px',
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      marginBottom: '7px',
                      fontSize: '13px',
                    }}
                  >
                    Full name
                  </span>

                  <input
                    required
                    value={authName}
                    onChange={(event) =>
                      setAuthName(event.target.value)
                    }
                    placeholder="Enter your name"
                    autoComplete="name"
                    style={authInputStyle}
                  />
                </label>
              )}

              <label
                style={{
                  display: 'block',
                  marginBottom: '14px',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    marginBottom: '7px',
                    fontSize: '13px',
                  }}
                >
                  Email address
                </span>

                <input
                  required
                  type="email"
                  value={authEmail}
                  onChange={(event) =>
                    setAuthEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  style={authInputStyle}
                />
              </label>

              <label
                style={{
                  display: 'block',
                  marginBottom: '14px',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    marginBottom: '7px',
                    fontSize: '13px',
                  }}
                >
                  Password
                </span>

                <input
                  required
                  type="password"
                  minLength={6}
                  value={authPassword}
                  onChange={(event) =>
                    setAuthPassword(event.target.value)
                  }
                  placeholder="Enter your password"
                  autoComplete={
                    authMode === 'login'
                      ? 'current-password'
                      : 'new-password'
                  }
                  style={authInputStyle}
                />
              </label>

              {authError && (
                <p
                  role="alert"
                  style={{
                    color: '#ff8585',
                    fontSize: '13px',
                  }}
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                style={{
                  width: '100%',
                  padding: '13px',
                  border: 0,
                  borderRadius: '9px',
                  background: '#42c879',
                  color: '#07130c',
                  fontWeight: 700,
                  cursor: authLoading ? 'wait' : 'pointer',
                  marginTop: '8px',
                }}
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <p
              style={{
                color: '#aab8b2',
                textAlign: 'center',
                fontSize: '13px',
                marginBottom: 0,
              }}
            >
              {authMode === 'login'
                ? "Don't have an account? "
                : 'Already registered? '}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(
                    authMode === 'login'
                      ? 'signup'
                      : 'login'
                  )

                  setAuthError('')
                }}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: '#53d68a',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                {authMode === 'login'
                  ? 'Sign up'
                  : 'Sign in'}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

const authInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px',
  borderRadius: '8px',
  border: '1px solid rgba(255,255,255,0.16)',
  background: '#192723',
  color: '#ffffff',
  outline: 'none',
}

export default App
