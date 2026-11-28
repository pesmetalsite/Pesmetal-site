'use client'
import { useEffect, useState } from 'react'
import { api, getToken } from '@/lib/api'

type Account = { id: string; name: string }
type Status = { configured: boolean; connected: boolean; accounts: Account[] }
type Campaign = { id: string; name: string; currency?: string; spend: number; impressions: number; clicks: number; messagingConversations: string | null }
type Report = { connected: boolean; availableAccounts?: Account[]; accountListPartial?: boolean; accounts: Array<Account & { rows: Campaign[]; partial?: boolean; unavailable?: boolean }> }

export function MetaAdsConnection() {
  const [status, setStatus] = useState<Status | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    const token = getToken()
    if (!token) return
    setAuthorized(true)
    const result = new URLSearchParams(window.location.search).get('meta')
    if (result === 'connected') setMessage('Conta autorizada. Você já pode consultar as contas autorizadas.')
    if (result === 'no-account') setMessage('O Facebook autorizado não tem acesso a nenhuma conta de anúncios.')
    if (result === 'error') setMessage('A autorização do Facebook não foi concluída.')
    api('/meta-ads/status', {}, token).then(setStatus).catch(() => setMessage('Não foi possível consultar a conexão.'))
  }, [])

  async function change(action: 'connect' | 'disconnect') {
    setBusy(true)
    setMessage('')
    try {
      const token = getToken() || undefined
      const result = await api(`/meta-ads/${action}`, { method: 'POST' }, token)
      if (action === 'connect') {
        const destination = new URL(result.url)
        if (destination.origin !== 'https://www.facebook.com') throw new Error('Endereço de autorização inválido.')
        window.location.assign(destination.href)
      } else {
        setStatus(await api('/meta-ads/status', {}, token))
        setMessage('Conta desconectada deste painel.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir a operação.')
    } finally { setBusy(false) }
  }

  if (!authorized) return null
  return (
    <section className="card mt-4">
      <h2 className="mb-2 text-lg font-semibold">Meta Ads</h2>
      <p className="mb-3">Autorize seu Facebook para ver no Dashboard as campanhas das suas contas de anúncios.</p>
      {status?.connected && <p className="mb-3">Contas autorizadas: {status.accounts.map(item => item.name).join(', ')}.</p>}
      {status && !status.configured && <p className="mb-3" role="status">Aguardando a configuração do aplicativo Meta da Pesmetal.</p>}
      <button type="button" className="btn btn-primary" disabled={busy || !status?.configured} onClick={() => change(status?.connected ? 'disconnect' : 'connect')}>
        {status?.connected ? 'Desconectar Meta Ads' : 'Conectar Meta Ads'}
      </button>
      {message && <p className="mt-2" role="status">{message}</p>}
    </section>
  )
}

const number = new Intl.NumberFormat('pt-BR')
function spend(value: number, currency?: string) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'BRL' }).format(value)
}

export function MetaAdsDashboard() {
  const [report, setReport] = useState<Report | null>(null)
  const [account, setAccount] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState(false)
  const [authorized, setAuthorized] = useState(false)

  useEffect(() => {
    const token = getToken()
    if (!token) return
    setAuthorized(true)
    setError(false)
    const request = new AbortController()
    api(account ? '/meta-ads/report?account=' + encodeURIComponent(account) : '/meta-ads/report', { signal: request.signal }, token)
      .then(value => { if (!request.signal.aborted) setReport(value) })
      .catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [attempt, account])

  if (!authorized) return null
  return (
    <section className="card mb-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Campanhas do Meta Ads · últimos 30 dias</h2>
        {report?.connected && <button type="button" className="btn btn-ghost" onClick={() => { setReport(null); setAttempt(value => value + 1) }}>Atualizar dados</button>}
      </div>
      {report?.connected && (report.availableAccounts?.length ?? 0) > 0 && (
        <div className="mb-3">
          <label className="label" htmlFor="dashboard-meta-account">Conta de anúncios</label>
          <select id="dashboard-meta-account" className="input" value={account || report.accounts[0]?.id || ''}
            onChange={event => { setReport(null); setAccount(event.target.value) }}>
            {report.availableAccounts?.map(item => <option value={item.id} key={item.id}>{item.name} · {item.id}</option>)}
          </select>
          {report.accountListPartial && <p>A Meta retornou apenas parte das contas.</p>}
        </div>
      )}
      {error ? <p role="alert">Não foi possível consultar a Meta. <button type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></p>
        : !report ? <p role="status">Carregando campanhas…</p>
        : !report.connected ? <a href="/conexoes" className="btn btn-primary">Conectar no painel de Conexões</a>
        : report.accounts.length === 0 ? <p>Nenhuma conta de anúncios disponível para este Facebook.</p>
        : report.accounts.map(account => (
          <section className="mb-4" key={account.id}>
            <h3 className="mb-2 font-semibold">{account.name}</h3>
            {account.unavailable ? <p role="alert">Dados indisponíveis para esta conta. Confira a autorização em Conexões.</p>
              : account.rows.length ? (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead><tr><th>Campanha</th><th>Gasto</th><th>Impressões</th><th>Cliques</th><th>Conversas por mensagem</th></tr></thead>
                    <tbody>{account.rows.map(row => <tr key={row.id}>
                      <td>{row.name}</td><td>{spend(row.spend, row.currency)}</td>
                      <td>{number.format(row.impressions)}</td><td>{number.format(row.clicks)}</td>
                      <td>{row.messagingConversations ?? '—'}</td>
                    </tr>)}</tbody>
                  </table>
                  {account.partial && <p>Mostrando as primeiras 50 campanhas retornadas pela Meta.</p>}
                </div>
              ) : <p>A Meta não retornou resultados para o período.</p>}
          </section>
        ))}
      <a className="mt-2 inline-block" href="/marketing">Ver atribuição de leads, orçamentos e vendas no WhatsApp</a>
    </section>
  )
}
