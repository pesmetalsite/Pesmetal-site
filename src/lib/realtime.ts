'use client'
import { useEffect, useRef } from 'react'
import { API_URL, getToken, invalidateCache } from './api'

export interface RealtimeEvent {
  entity: string
  action: 'created' | 'updated' | 'deleted'
  data: Record<string, any>
  ts: string
}

type Handler = (event: RealtimeEvent) => void
const handlers = new Set<Handler>()
const seen = new Set<string>()
const cachePrefixes: Record<string, string> = {
  contacts: '/contacts',
  leads: '/leads',
  conversations: '/whatsapp/conversations',
  appointments: '/appointments',
  quotes: '/quotes',
  notifications: '/notifications',
}
let controller: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let currentToken: string | null = null

function dispatch(event: RealtimeEvent) {
  if (!event?.entity || !event.ts) return
  const key = JSON.stringify(event)
  if (seen.has(key)) return
  seen.add(key)
  if (seen.size > 256) seen.delete(seen.values().next().value!)
  const prefix = cachePrefixes[event.entity]
  if (prefix) invalidateCache(prefix)
  handlers.forEach((handler) => {
    try { handler(event) } catch (error) { console.error('Realtime handler failed', error) }
  })
}

async function connect() {
  const token = getToken()
  if (!token || !handlers.size || document.hidden || controller) return
  if (token !== currentToken) {
    seen.clear()
    currentToken = token
  }
  const request = new AbortController()
  controller = request
  const headers = { Authorization: `Bearer ${token}` }
  const connectTimeout = setTimeout(() => request.abort(), 10000)
  let retry = true
  try {
    const response = await fetch(`${API_URL}/realtime/stream`, {
      headers, cache: 'no-store', signal: request.signal,
    })
    clearTimeout(connectTimeout)
    if (response.status === 401) { retry = false; return }
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
      throw new Error('Realtime stream unavailable')
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let pending = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      pending += value
      const lines = pending.split('\n')
      pending = lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        try { dispatch(JSON.parse(line.slice(6))) } catch { /* ignore invalid events */ }
      }
    }
  } catch {
    if (controller === request && handlers.size && !document.hidden) {
      try {
        const response = await fetch(`${API_URL}/realtime/events`, {
          headers, cache: 'no-store', signal: AbortSignal.timeout(5000),
        })
        if (response.status === 401) retry = false
        if (response.ok && controller === request) {
          const events = await response.json()
          if (Array.isArray(events)) events.forEach(dispatch)
        }
      } catch { /* reconnect on the next attempt */ }
    }
  } finally {
    clearTimeout(connectTimeout)
    if (controller === request) {
      controller = null
      if (retry && handlers.size && !document.hidden) timer = setTimeout(connect, 5000)
    }
  }
}

function onVisibilityChange() {
  if (timer) clearTimeout(timer)
  if (document.hidden) {
    controller?.abort()
    controller = null
  } else {
    void connect()
  }
}

export function useRealtime(onEvent: Handler, entities?: string[]) {
  const current = useRef({ onEvent, entities })
  current.current = { onEvent, entities }

  useEffect(() => {
    const handler: Handler = (event) => {
      const { onEvent, entities } = current.current
      if (!entities?.length || entities.includes(event.entity)) onEvent(event)
    }
    handlers.add(handler)
    if (handlers.size === 1) {
      document.addEventListener('visibilitychange', onVisibilityChange)
      void connect()
    }
    return () => {
      handlers.delete(handler)
      if (!handlers.size) {
        document.removeEventListener('visibilitychange', onVisibilityChange)
        controller?.abort()
        controller = null
        if (timer) clearTimeout(timer)
      }
    }
  }, [])
}
