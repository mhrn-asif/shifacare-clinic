'use client';
import { useEffect, useRef, useState } from 'react';
import { Rich } from './ui';

const SUGGESTIONS = [
  'Book a dentist for Wednesday',
  'Is Dr. Nadia free on Friday?',
  'parson busy hoon, Friday kar do',
  'Show my appointments',
];

function Slip({ card, onDecide, busyId }) {
  const done = card.status && card.status !== 'PENDING';
  const label = { BOOK: 'New appointment', RESCHEDULE: 'Reschedule', CANCEL: 'Cancel appointment' }[card.action];
  const stateText = { CONFIRMED: 'Confirmed', DECLINED: 'Not changed', FAILED: 'Could not be completed', SUPERSEDED: 'Replaced by a newer request' }[card.status];
  return (
    <div className={`slip mt-3 overflow-hidden rounded-xl border border-pine-200 bg-white shadow-sm ${done ? 'opacity-80' : ''}`} style={{ '--perf': done ? '100%' : '66%' }} data-testid="confirm-card">
      <div className="flex">
        <div className={`w-1.5 ${card.action === 'CANCEL' ? 'bg-red-400' : 'bg-saffron-400'}`} />
        <div className="flex-1 p-4">
          <div className="text-xs font-semibold text-pine-600">{label}</div>
          <div className="mt-0.5 font-display text-lg font-semibold text-pine-900">{card.doctor.name}</div>
          <div className="text-sm text-stone-500">{card.doctor.specialty}{card.forWhom ? ` · for ${card.forWhom}` : ''}</div>
          <div className="mt-3 space-y-1 text-sm">
            {card.from && <div className={card.to ? 'text-stone-500 line-through' : 'font-medium'}>{card.from.longDate} · {card.from.time}</div>}
            {card.to && <div className="text-base font-semibold text-pine-900">{card.to.longDate} · {card.to.time}</div>}
          </div>
        </div>
      </div>
      <div className="border-t border-dashed border-pine-200 px-4 py-3">
        {done ? (
          <div className="text-sm font-medium text-stone-600">{stateText}</div>
        ) : (
          <div className="flex gap-2">
            <button disabled={busyId === card.proposalId} onClick={() => onDecide(card.proposalId, 'confirm')}
              className="flex-1 rounded-lg bg-pine-700 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60">Confirm</button>
            <button disabled={busyId === card.proposalId} onClick={() => onDecide(card.proposalId, 'decline')}
              className="flex-1 rounded-lg border border-stone-300 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60">Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Bubble({ m, onDecide, busyId }) {
  const mine = m.role === 'user';
  const emergency = m.meta?.kind === 'emergency';
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
        mine ? 'rounded-br-sm bg-pine-700 text-white'
        : emergency ? 'rounded-bl-sm border-2 border-red-500 bg-red-50 text-red-900'
        : 'rounded-bl-sm border border-pine-100 bg-white'}`}>
        <Rich text={m.content} />
        {m.meta?.card && <Slip card={m.meta.card} onDecide={onDecide} busyId={busyId} />}
        {!mine && m.meta?.engine === 'rules' && <div className="mt-1.5 text-[11px] text-stone-400">Built-in assistant</div>}
      </div>
    </div>
  );
}

export default function ChatPanel({ onChanged, prefill, clearPrefill, userName }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    fetch('/api/chat', { cache: 'no-store' }).then((r) => r.json()).then((d) => { setMessages(d.messages || []); setLoaded(true); });
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, steps]);
  useEffect(() => {
    if (prefill) { setInput(prefill); clearPrefill(); inputRef.current?.focus(); }
  }, [prefill, clearPrefill]);

  const setCardStatus = (id, status) =>
    setMessages((ms) => ms.map((m) => (m.meta?.card?.proposalId === id ? { ...m, meta: { ...m.meta, card: { ...m.meta.card, status } } } : m)));

  async function send(text) {
    text = text.trim();
    if (!text || busy) return;
    setInput(''); setBusy(true); setSteps([]);
    setMessages((ms) => [...ms, { id: 'tmp-' + Date.now(), role: 'user', content: text, meta: {} }]);
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }) });
      if (!res.ok || !res.body) throw new Error('Request failed');
      const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.type === 'status') setSteps((s) => [...s, ev.text]);
          else if (ev.type === 'final') {
            setMessages((ms) => [...ms, ev.message]);
            if (ev.proposal) setCardStatus(ev.proposal.id, ev.proposal.status);
            onChanged();
          } else if (ev.type === 'error') {
            setMessages((ms) => [...ms, { id: 'err-' + Date.now(), role: 'assistant', content: ev.text, meta: {} }]);
          }
        }
      }
    } catch (e) {
      setMessages((ms) => [...ms, { id: 'err-' + Date.now(), role: 'assistant', content: 'I could not reach the server. Please try again.', meta: {} }]);
    } finally { setBusy(false); setSteps([]); }
  }

  async function decide(proposalId, decision) {
    setBusyId(proposalId);
    try {
      const r = await fetch('/api/appointments/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proposalId, decision }) });
      const d = await r.json();
      if (d.status) setCardStatus(proposalId, d.status);
      if (d.chatMessage) setMessages((ms) => [...ms, d.chatMessage]);
      onChanged();
    } finally { setBusyId(null); }
  }

  return (
    <section className="flex h-[calc(100vh-150px)] min-h-[480px] flex-col rounded-2xl border border-pine-200 bg-pine-50/60 shadow-sm">
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {loaded && messages.length === 0 && (
          <div className="rounded-xl border border-pine-100 bg-white p-4 text-[15px]">
            <p className="font-medium">Assalam o Alaikum {userName.split(' ')[0]}! 👋</p>
            <p className="mt-1 text-stone-600">Tell me what you need — I can book, reschedule or cancel appointments and check real free slots. English or Roman Urdu both work.</p>
          </div>
        )}
        {messages.map((m) => <Bubble key={m.id} m={m} onDecide={decide} busyId={busyId} />)}

        {busy && (
          <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-pine-100 bg-white px-4 py-3 text-sm" data-testid="progress">
            <ul className="space-y-1 text-stone-500">
              {steps.slice(0, -1).map((s, i) => <li key={i}>✓ {s}</li>)}
            </ul>
            <div className="mt-1 flex items-center gap-2 font-medium text-pine-800">
              <span className="dots inline-flex gap-0.5"><span>●</span><span>●</span><span>●</span></span>
              {steps[steps.length - 1] || 'Thinking…'}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-pine-200 bg-white p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)} disabled={busy}
              className="rounded-full border border-pine-200 bg-pine-50 px-3 py-1 text-xs font-medium text-pine-800 hover:border-pine-500 disabled:opacity-50">{s}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
          <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={800}
            placeholder="e.g. Reschedule my appointment to Friday at 11:00" aria-label="Message"
            className="flex-1 rounded-lg border border-stone-300 px-3 py-2.5 text-[15px] focus:border-pine-600" />
          <button disabled={busy || !input.trim()} className="rounded-lg bg-pine-700 px-5 font-semibold text-white hover:bg-pine-800 disabled:opacity-50">Send</button>
        </form>
      </div>
    </section>
  );
}
