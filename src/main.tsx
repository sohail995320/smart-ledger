import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState, FormEvent, ReactNode } from 'react'
import { createClient, Session } from '@supabase/supabase-js'
import './index.css'

const RECOVERY = location.hash.includes('type=recovery') // read before Supabase clears it
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
// createClient throws when the URL/key are missing, which would blank the page;
// fall back to harmless placeholders and show a setup message instead (see App).
const db = createClient(SUPABASE_URL || 'https://placeholder.supabase.co', SUPABASE_ANON_KEY || 'placeholder-anon-key')

let lang = 'en'
try { lang = localStorage.getItem('lang') || 'en' } catch {}
const L = (en: string, ur: string) => (lang === 'ur' ? ur : en)

const input = 'w-full min-h-11 rounded-xl border border-slate-300 bg-white p-3'
const btn = 'min-h-11 rounded-xl px-4 py-2 font-semibold disabled:opacity-40 '
const green = btn + 'bg-emerald-700 text-white'
const plain = btn + 'border border-slate-300 bg-white'
const card = 'rounded-2xl bg-white p-4 shadow-sm'

type Pair = [string, string]
const ADJ: Record<string, Pair> = { adjust_debit: ['Adjustment: they owe more', 'درستگی: آپ کے لینے بڑھائیں'], adjust_credit: ['Adjustment: you owe more', 'درستگی: آپ کے دینے بڑھائیں'] }
const TYPES: Record<string, Record<string, Pair>> = {
  customer: { debit: ['Credit sale', 'ادھار فروخت'], payment_received: ['Payment received', 'وصولی'], credit: ['Sales return / discount', 'مال واپسی / رعایت'], refund: ['Money returned to customer', 'گاہک کو رقم واپس'], opening_debit: ['Old balance: they owe you', 'پرانا حساب: آپ نے لینے ہیں'], opening_credit: ['Old balance: you owe them', 'پرانا حساب: آپ نے دینے ہیں'], ...ADJ },
  supplier: { credit: ['Credit purchase', 'ادھار خرید'], payment_made: ['Payment to supplier', 'سپلائر کو ادائیگی'], debit: ['Purchase return / discount', 'خرید واپسی / رعایت'], opening_credit: ['Old balance: you owe them', 'پرانا حساب: آپ نے دینے ہیں'], opening_debit: ['Old balance: they owe you', 'پرانا حساب: آپ نے لینے ہیں'], ...ADJ },
}
const METHODS: Record<string, string> = { Cash: 'نقد', 'Bank transfer': 'بینک', JazzCash: 'جاز کیش', Easypaisa: 'ایزی پیسہ', Card: 'کارڈ', Other: 'دیگر' }
const method = (m: string) => L(m, METHODS[m] ?? m)
const cents = (v: string | number) => Math.round(Number(v) * 100)
const money = (c: number) => (Math.abs(c) / 100).toLocaleString('en-PK', { minimumFractionDigits: 2 })
const today = () => new Date().toLocaleDateString('en-CA')
const balanceText = (c: number) => c > 0 ? L('They owe you', 'آپ نے لینے ہیں') : c < 0 ? L('You owe them', 'آپ نے دینے ہیں') : L('Settled', 'حساب برابر')
const tone = (c: number) => c > 0 ? 'text-emerald-700' : c < 0 ? 'text-red-700' : 'text-slate-500'

function friendly(m: string) {
  if (/fetch|network/i.test(m)) return L('No connection. Check recent entries before trying again.', 'انٹرنیٹ نہیں۔ دوبارہ کوشش سے پہلے حالیہ اندراج دیکھیں۔')
  if (/invalid login/i.test(m)) return L('Wrong email or password.', 'ای میل یا پاس ورڈ غلط ہے۔')
  if (/not confirmed/i.test(m)) return L('Please confirm your email first.', 'پہلے اپنی ای میل کی تصدیق کریں۔')
  if (/rate limit/i.test(m)) return L('Too many tries. Please wait a while.', 'بہت زیادہ کوششیں۔ کچھ دیر انتظار کریں۔')
  return L('Something went wrong: ', 'مسئلہ پیش آیا: ') + m
}
function form(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}

function App() {
  const [session, setSession] = useState<Session | null>()
  const [recovery, setRecovery] = useState(RECOVERY)
  const [language, setLanguage] = useState(lang)
  lang = language
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr'
    try { localStorage.setItem('lang', language) } catch {}
  }, [language])
  useEffect(() => {
    db.auth.getSession().then(r => setSession(r.data.session))
    const s = db.auth.onAuthStateChange((ev, v) => { setSession(v); if (ev === 'PASSWORD_RECOVERY') setRecovery(true) })
    return () => s.data.subscription.unsubscribe()
  }, [])
  if (!CONFIGURED) return <div className="mx-auto max-w-md p-6"><div className={card + ' space-y-2'}><h1 className="text-xl font-bold">Smart Ledger — setup needed</h1><p>Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env</code>, fill in <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, run the SQL migrations in <code>supabase/migrations/</code>, then restart the app.</p></div></div>
  return <main className="mx-auto max-w-2xl space-y-4 p-4">
    <header className="flex items-center justify-between rounded-2xl bg-emerald-900 p-4 text-white print:hidden">
      <h1 className="text-xl font-bold">📒 Smart Ledger</h1>
      <button className={btn + 'bg-white text-emerald-900'} onClick={() => setLanguage(language === 'ur' ? 'en' : 'ur')}>{language === 'ur' ? 'English' : 'اردو'}</button>
    </header>
    {session === undefined ? <p>{L('Loading…', 'لوڈ ہو رہا ہے…')}</p> : !session ? <Auth /> : recovery ? <NewPassword done={() => setRecovery(false)} /> : <Ledger key={session.user.id} email={session.user.email ?? ''} />}
  </main>
}

function NewPassword({ done }: { done: () => void }) {
  const [msg, setMsg] = useState('')
  return <form className={card + ' space-y-3'} onSubmit={async e => { const { error } = await db.auth.updateUser({ password: form(e).password }); if (error) setMsg(error.message); else done() }}>
    <input className={input} name="password" type="password" minLength={8} required placeholder={L('New password (8+ characters)', 'نیا پاس ورڈ (کم از کم 8 حروف)')} />
    <button className={green}>{L('Save new password', 'نیا پاس ورڈ محفوظ کریں')}</button>
    <p role="status">{msg && friendly(msg)}</p>
  </form>
}

function Auth() {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const email = useRef<HTMLInputElement>(null)
  async function submit(e: FormEvent<HTMLFormElement>) {
    const up = (e.nativeEvent as SubmitEvent).submitter?.id === 'up'
    const f = form(e) as { email: string; password: string }
    setBusy(true)
    const { error } = up ? await db.auth.signUp({ ...f, options: { emailRedirectTo: location.origin } }) : await db.auth.signInWithPassword(f)
    setBusy(false)
    setMsg(error ? friendly(error.message) : up ? L('Account created. Check your email if asked.', 'اکاؤنٹ بن گیا۔ ضرورت ہو تو ای میل دیکھیں۔') : '')
  }
  async function forgot() {
    const address = email.current?.value
    if (!address) return setMsg(L('Type your email first.', 'پہلے ای میل لکھیں۔'))
    const { error } = await db.auth.resetPasswordForEmail(address, { redirectTo: location.origin })
    setMsg(error ? friendly(error.message) : L('If the account exists, a reset link was sent.', 'اگر اکاؤنٹ موجود ہے تو لنک بھیج دیا گیا ہے۔'))
  }
  return <form className={card + ' space-y-3'} onSubmit={submit}>
    <p>{L('Simple online khata for your shop.', 'آپ کی دکان کا آسان آن لائن کھاتہ۔')}</p>
    <input ref={email} className={input} name="email" type="email" required placeholder={L('Email', 'ای میل')} />
    <input className={input} name="password" type="password" minLength={8} required placeholder={L('Password', 'پاس ورڈ')} />
    <button className={green + ' w-full'} disabled={busy}>{L('Log in', 'لاگ ان')}</button>
    <button id="up" className={plain + ' w-full'} disabled={busy}>{L('Create account', 'نیا اکاؤنٹ بنائیں')}</button>
    <button type="button" className="min-h-11 underline" onClick={forgot}>{L('Forgot password?', 'پاس ورڈ بھول گئے؟')}</button>
    <p role="status">{msg}</p>
    <nav className="flex flex-wrap gap-4 underline"><a href="/khata-guide.html">{L('Khata guide', 'کھاتہ گائیڈ')}</a><a href="/about.html">{L('About and contact', 'تعارف اور رابطہ')}</a><a href="/privacy.html">{L('Privacy', 'رازداری')}</a></nav>
  </form>
}

function Modal({ title, children }: { title: string; children: ReactNode }) {
  return <div className="fixed inset-0 z-10 flex items-end justify-center bg-black/50 p-3 sm:items-center">
    <div role="dialog" aria-modal="true" aria-label={title} className={card + ' max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto'}><h2 className="text-lg font-bold">{title}</h2>{children}</div>
  </div>
}

type Open = { kind: 'entry'; party: any; type: string; request: string } | { kind: 'party'; party?: any } | { kind: 'reverse'; row: any }

function Ledger({ email }: { email: string }) {
  const [biz, setBiz] = useState<any>()
  const [parties, setParties] = useState<any[]>([])
  const [rows, setRows] = useState<any[]>([])
  const [limit, setLimit] = useState(20)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [open, setOpen] = useState<Open | null>(null)
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [statement, setStatement] = useState<{ party: any; rows: any[] } | null>(null)

  async function load(n = limit) {
    const b = await db.from('businesses').select('id,name,currency').order('created_at').limit(1)
    if (b.error) return setMsg(friendly(b.error.message))
    const first = b.data[0] ?? null
    if (first) {
      const p = await db.from('balances').select('*').eq('business_id', first.id).order('name')
      const t = await db.from('transactions').select('*').eq('business_id', first.id).order('created_at', { ascending: false }).limit(n)
      const error = p.error ?? t.error
      if (error) return setMsg(friendly(error.message))
      setParties(p.data ?? []); setRows(t.data ?? [])
    }
    setBiz(first)
  }
  useEffect(() => {
    load()
    const f = () => setOnline(navigator.onLine)
    addEventListener('online', f); addEventListener('offline', f)
    return () => { removeEventListener('online', f); removeEventListener('offline', f) }
  }, [])

  async function run(job: () => PromiseLike<{ error: { message: string } | null }>) {
    if (lock.current) return
    lock.current = true; setBusy(true); setMsg('')
    const { error } = await job()
    if (error) setMsg(friendly(error.message))
    else { setOpen(null); setMsg('✅ ' + L('Saved', 'محفوظ ہو گیا')); await load() }
    lock.current = false; setBusy(false)
  }
  async function showStatement(party: any) {
    const r = await db.from('transactions').select('*').eq('party_id', party.id).order('occurred_on').order('created_at')
    if (r.error) return setMsg(friendly(r.error.message))
    if (r.data.length >= 1000) return setMsg(L('Too many entries for one statement.', 'ایک تفصیل کے لیے اندراج بہت زیادہ ہیں۔'))
    setMsg(''); setStatement({ party, rows: r.data })
  }

  if (biz === undefined) return <div><p>{msg || L('Loading…', 'لوڈ ہو رہا ہے…')}</p>{msg && <button className={plain} onClick={() => load()}>{L('Try again', 'دوبارہ کوشش کریں')}</button>}</div>
  const logout = <button className={plain} onClick={() => db.auth.signOut()}>{L('Log out', 'لاگ آؤٹ')}</button>
  if (!biz) return <form className={card + ' space-y-3'} onSubmit={e => { const f = form(e); run(() => db.rpc('create_business', { p_name: f.name })) }}>
    <input className={input} name="name" required pattern=".*\S.*" placeholder={L('Your shop name', 'آپ کی دکان کا نام')} />
    <button className={green} disabled={busy}>{L('Create shop', 'دکان بنائیں')}</button> {logout}<p role="status">{msg}</p>
  </form>

  const find = (id: string) => parties.find(p => p.id === id)
  const label = (r: any) => r.type === 'reversal' ? L('Cancelled entry (reversal)', 'منسوخی') : L(...(TYPES[find(r.party_id)?.kind]?.[r.type] ?? [r.type, r.type] as Pair))
  const amount = (c: number) => <bdi>{biz.currency} {money(c)}</bdi>

  if (statement) {
    const { party } = statement
    const final = statement.rows.reduce((a, r) => a + cents(r.signed), 0)
    // Wording for the person receiving it, not the shopkeeper
    const summary = final > 0 ? L(`You owe ${biz.name}`, `آپ کے ذمے ${biz.name} کی رقم`) : final < 0 ? L(`${biz.name} owes you`, `${biz.name} کے ذمے آپ کی رقم`) : L('Settled', 'حساب برابر')
    const text = `${biz.name}\n${L('Statement for', 'کھاتہ تفصیل')}: ${party.name}\n${L('Date', 'تاریخ')}: ${today()}\n${summary}: ${biz.currency} ${money(final)}`
    let running = 0
    return <div className={card + ' space-y-3'}>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button className={plain} onClick={() => setStatement(null)}>{L('Back', 'واپس')}</button>
        <button className={plain} onClick={() => print()}>{L('Print / PDF', 'پرنٹ / PDF')}</button>
        <button className={green} onClick={() => navigator.clipboard.writeText(text).then(() => setMsg(L('Copied. Paste in WhatsApp.', 'کاپی ہو گیا۔ واٹس ایپ میں پیسٹ کریں۔')), () => setMsg(L('Could not copy.', 'کاپی نہیں ہو سکا۔')))}>{L('Copy for WhatsApp', 'واٹس ایپ کے لیے کاپی کریں')}</button>
      </div>
      <p role="status" className="print:hidden">{msg}</p>
      <h2 className="text-xl font-bold">{biz.name}</h2>
      <p>{L('Statement for', 'کھاتہ تفصیل')}: <b>{party.name}</b> <bdi>{party.phone}</bdi><br />{L('Printed', 'تاریخ')}: <bdi>{today()}</bdi></p>
      <p className="text-lg font-bold">{summary}: {amount(final)}</p>
      <table className="w-full text-sm"><thead><tr className="border-b"><th className="text-start">{L('Entry', 'اندراج')}</th><th className="text-end">{L('Amount', 'رقم')}</th><th className="text-end">{L('Balance', 'بقایا')}</th></tr></thead>
        <tbody>{statement.rows.map(r => { running += cents(r.signed); return <tr key={r.id} className="border-b align-top">
          <td className="py-2">{label(r)}<br /><small><bdi>{r.occurred_on}</bdi> · {method(r.method)} {r.type !== 'reversal' && r.description}</small></td>
          <td className="text-end">{money(cents(r.signed))}</td>
          <td className="text-end">{money(running)}<br /><small>{running > 0 ? L(`owed to ${biz.name}`, 'دکان کے لینے') : running < 0 ? L(`${biz.name} owes`, 'دکان کے دینے') : L('settled', 'برابر')}</small></td>
        </tr> })}</tbody></table>
    </div>
  }

  const total = (sign: number) => parties.reduce((a, p) => a + (cents(p.balance) * sign > 0 ? Math.abs(cents(p.balance)) : 0), 0)
  const q = search.trim().toLowerCase()
  const shown = parties.filter(p => (tab === 'all' || p.kind === tab) && (p.name + ' ' + (p.phone ?? '')).toLowerCase().includes(q))
  const entry = (party: any, type: string) => { setMsg(''); setOpen({ kind: 'entry', party, type, request: crypto.randomUUID() }) }
  const off = busy || !online
  const actions = <div className="flex gap-2"><button className={green + ' flex-1'} disabled={off}>{busy ? L('Saving…', 'محفوظ ہو رہا ہے…') : L('Save', 'محفوظ کریں')}</button><button type="button" className={plain} disabled={busy} onClick={() => setOpen(null)}>{L('Cancel', 'منسوخ')}</button></div>
  const error = <p role="alert" className="text-red-700">{msg}</p>

  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-2"><div className="min-w-0"><b className="text-lg">{biz.name}</b><p className="truncate text-sm text-slate-500">{email}</p></div>{logout}</div>
    {!online && <p className="rounded-xl bg-amber-200 p-3">{L('You are offline. Saving is off.', 'آپ آف لائن ہیں۔ محفوظ کرنا بند ہے۔')}</p>}
    <div className="grid grid-cols-2 gap-3">{[1, -1].map(s => <div key={s} className={card}>{s > 0 ? L('You will receive', 'آپ نے لینے ہیں') : L('You will pay', 'آپ نے دینے ہیں')}<p className={'text-xl font-bold ' + tone(s)}>{amount(total(s))}</p></div>)}</div>
    <p role="status" className="font-semibold">{msg}</p>
    <button className={green + ' w-full'} disabled={off} onClick={() => { setMsg(''); setOpen({ kind: 'party' }) }}>+ {L('Add customer or supplier', 'گاہک یا سپلائر شامل کریں')}</button>
    <input className={input} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={L('Search name or phone', 'نام یا فون تلاش کریں')} />
    <div className="grid grid-cols-3 gap-2">{[['all', L('All', 'سب')], ['customer', L('Customers', 'گاہک')], ['supplier', L('Suppliers', 'سپلائرز')]].map(([k, v]) => <button key={k} aria-pressed={tab === k} className={tab === k ? green : plain} onClick={() => setTab(k)}>{v}</button>)}</div>
    {!shown.length && <p className={card}>{parties.length ? L('No match found.', 'کوئی نتیجہ نہیں ملا۔') : L('Start by adding your first customer.', 'پہلا گاہک شامل کر کے شروع کریں۔')}</p>}
    {shown.map(p => { const c = cents(p.balance), cust = p.kind === 'customer'; return <article key={p.id} className={card + ' space-y-2'}>
      <div className="flex justify-between gap-2"><b>{p.name}</b><small>{cust ? L('Customer', 'گاہک') : L('Supplier', 'سپلائر')} <bdi>{p.phone}</bdi></small></div>
      <p className={'text-lg font-bold ' + tone(c)}>{balanceText(c)}: {amount(c)}</p>
      <div className="grid grid-cols-2 gap-2">
        <button className={btn + 'bg-amber-100 text-amber-900'} disabled={off} onClick={() => entry(p, cust ? 'debit' : 'credit')}>{cust ? L('Give credit', 'ادھار دیں') : L('Credit purchase', 'ادھار خرید')}</button>
        <button className={green} disabled={off} onClick={() => entry(p, cust ? 'payment_received' : 'payment_made')}>{cust ? L('Receive payment', 'وصولی کریں') : L('Pay supplier', 'ادائیگی کریں')}</button>
        <button className={plain} onClick={() => showStatement(p)}>{L('Statement', 'کھاتہ تفصیل')}</button>
        <button className={plain} disabled={off} onClick={() => { setMsg(''); setOpen({ kind: 'party', party: p }) }}>{L('Edit', 'تبدیل کریں')}</button>
      </div>
    </article> })}

    <h2 className="text-lg font-bold">{L('Recent entries', 'حالیہ اندراج')}</h2>
    {!rows.length && <p>{L('No entries yet.', 'ابھی کوئی اندراج نہیں۔')}</p>}
    {rows.map(r => <div key={r.id} className={card}>
      <div className="flex justify-between gap-2"><b>{find(r.party_id)?.name}</b><b>{amount(cents(r.signed))}</b></div>
      <p>{label(r)} <span className="rounded-full bg-slate-100 px-2 text-sm">{method(r.method)}</span></p>
      <small><bdi>{r.occurred_on}</bdi> {r.type !== 'reversal' && r.description}</small>
      {!r.reverses && !rows.some(x => x.reverses === r.id) && <button className="ms-3 min-h-11 text-red-700 underline" disabled={off} onClick={() => { setMsg(''); setOpen({ kind: 'reverse', row: r }) }}>{L('Cancel this entry', 'یہ اندراج منسوخ کریں')}</button>}
    </div>)}
    {rows.length === limit && limit < 1000 && <button className={plain + ' w-full'} onClick={() => { setLimit(limit + 20); load(limit + 20) }}>{L('Load more', 'مزید دیکھیں')}</button>}

    {open?.kind === 'entry' && <Modal title={open.party.name}>
      <form className="space-y-3" onSubmit={e => { const f = form(e); run(() => db.rpc('add_entry', { p_business: biz.id, p_party: open.party.id, p_type: f.type, p_amount: f.amount, p_method: f.method, p_desc: f.desc, p_date: f.date, p_request: open.request })) }}>
        <select className={input} name="type" defaultValue={open.type}>{Object.entries(TYPES[open.party.kind]).map(([k, v]) => <option key={k} value={k}>{L(...v)}</option>)}</select>
        <input className={input + ' text-2xl'} name="amount" autoFocus required inputMode="decimal" pattern="\d+(\.\d{1,2})?" placeholder={L('Amount', 'رقم')} />
        <select className={input} name="method">{Object.keys(METHODS).map(m => <option key={m} value={m}>{method(m)}</option>)}</select>
        <input className={input} name="date" type="date" defaultValue={today()} required />
        <input className={input} name="desc" placeholder={L('Note (optional)', 'تفصیل (اختیاری)')} />
        {error}{actions}
      </form>
    </Modal>}
    {open?.kind === 'party' && <Modal title={open.party ? L('Edit details', 'تفصیل تبدیل کریں') : L('Add new', 'نیا شامل کریں')}>
      <form className="space-y-3" onSubmit={e => { const f = form(e); const values = { name: f.name.trim(), phone: f.phone.trim() }; run(() => open.party ? db.from('parties').update(values).eq('id', open.party.id) : db.from('parties').insert({ ...values, kind: f.kind, business_id: biz.id })) }}>
        <input className={input} name="name" required pattern=".*\S.*" autoFocus defaultValue={open.party?.name} placeholder={L('Name', 'نام')} />
        <input className={input} name="phone" type="tel" defaultValue={open.party?.phone ?? ''} placeholder={L('Phone (optional)', 'فون (اختیاری)')} />
        {!open.party && <select className={input} name="kind" defaultValue={tab === 'supplier' ? 'supplier' : 'customer'}><option value="customer">{L('Customer', 'گاہک')}</option><option value="supplier">{L('Supplier', 'سپلائر')}</option></select>}
        {error}{actions}
      </form>
    </Modal>}
    {open?.kind === 'reverse' && <Modal title={L('Cancel this entry?', 'یہ اندراج منسوخ کریں؟')}>
      <p>{find(open.row.party_id)?.name}: {label(open.row)}, {amount(cents(open.row.signed))}</p>{error}
      <div className="flex gap-2"><button className={btn + 'flex-1 bg-red-700 text-white'} disabled={off} onClick={() => run(() => db.rpc('reverse_entry', { p_id: open.row.id }))}>{L('Yes, cancel it', 'ہاں، منسوخ کریں')}</button><button className={plain} disabled={busy} onClick={() => setOpen(null)}>{L('No', 'نہیں')}</button></div>
    </Modal>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)
