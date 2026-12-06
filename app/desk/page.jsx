'use client';

import { useRef, useState } from 'react';
import { demoLedger, portDemo, sample, stages } from '../reconcile.mjs';
import './desk.css';
import { usePortMotion } from '../motion';
import { Button } from '@/components/base/buttons/button';

function Marked({ text, quote }) {
  if (!quote || !text.includes(quote)) return text;
  const parts = text.split(quote);
  return parts.map((part, index) => (
    <span key={`${index}-${part.slice(0, 12)}`}>
      {index > 0 && <mark>{quote}</mark>}
      {part}
    </span>
  ));
}

function Source({ title, text, quote, missing, editing, disabled, maxLength, onEdit, onChange }) {
  return (
    <section className="source" data-evidence>
      <div className="source-head">
        <h2>{title}</h2>
        <button type="button" disabled={disabled} onClick={onEdit}>{editing ? '完成' : '编辑'}</button>
      </div>
      {editing ? (
        <textarea aria-label={title} rows={4} maxLength={maxLength} disabled={disabled} value={text} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <button type="button" className="prose" disabled={disabled} onClick={onEdit}>
          <Marked text={text} quote={quote} />
        </button>
      )}
      {missing && <p className="missing">{missing}</p>}
    </section>
  );
}

export default function Page() {
  const [email, setEmail] = useState(portDemo[1].email);
  const [record, setRecord] = useState(portDemo[1].record);
  const [active, setActive] = useState('clause-0');
  const [proof,setProof] = useState('');
  const [phase,setPhase] = useState(1);
  const [editing, setEditing] = useState('');
  const [copied, setCopied] = useState('');
  const [ledger, setLedger] = useState(() => ({...demoLedger(portDemo[1].email,portDemo[1].record),source:'内置案例'}));
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const desk = useRef(null);
  usePortMotion(desk, ledger, active);
  const row = ledger?.rows.find((item) => item.id === active) || ledger?.rows[0];

  const portRow = ledger?.rows.find(item => item.kind === 'port');
  const selectedIndex = ledger?.rows.findIndex(item=>item.id===row?.id) ?? -1;

  function loadCase(index) {
    const snapshot = index === null ? {...sample,proof:''} : portDemo[index];
    setEmail(snapshot.email);
    setRecord(snapshot.record);
    setProof(snapshot.proof);
    setPhase(index);
    setLedger({...demoLedger(snapshot.email,snapshot.record,snapshot.proof),source:'内置案例'});
    setActive('clause-0');
    setEditing('');
    setError('');
    setCopied('');
  }

  function change(setter, value) {
    setter(value);
    setPhase(null);
    setLedger(null);
    setError('');
    setCopied('');
  }

  async function analyze() {
    setEditing('');
    setLedger(null);
    setError('');
    setCopied('');
    setBusy(true);
    try {
      const response = await fetch('/api/reconcile', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,record,proof})});
      const body = await response.json();
      if (!response.ok) throw Error(body.error);
      setLedger(body);
      setActive(body.rows[0].id);
    } catch (cause) {
      setError(cause.message || '连接失败，请重试');
    } finally {
      setBusy(false);
    }
  }

  function edit(which) {
    setEditing((current) => (current === which ? '' : which));
    setCopied('');
  }

  async function copyReply() {
    if (busy || editing || !ledger?.reply) return;
    try {
      await navigator.clipboard.writeText(ledger.reply);
      setCopied('已复制');
    } catch {
      setCopied('请选中回信手动复制');
    }
  }

  return (
    <div className="desk" ref={desk}>
      <header className="topbar">
        <div className="wrap">
          <div className="crumb">
            <p className="brand">PortProof</p>
            <a href="/">返回交付校对</a>
          </div>
          <h1 data-arrive>跨境订单变更核对台</h1>
          <p className="lede">把客户变更请求与订单、装箱或仓库记录逐条核对，确认每项承诺能说到哪一步。</p>
        </div>
      </header>

      <main className="wrap">
        <div className="desk-actions" aria-label="载入案例">
          <button type="button" disabled={busy} aria-pressed={email===sample.email && phase===null} onClick={()=>loadCase(null)}>餐椅改色</button>
          <button type="button" disabled={busy} aria-pressed={phase!==null} onClick={()=>loadCase(0)}>目的港与数量变更</button>
        </div>
        {phase!==null && <section className="route-rail" aria-label="目的港案例进展">
          <div><h2>汉堡 → 鹿特丹</h2><p>点下一份证据，看改港回信如何变化。留意另一项请求：订单共 80 箱，本次要发的 40 箱仍待核实。</p></div>
          <ol>{portDemo.map((step,i)=><li key={step.state}><button disabled={busy} type="button" aria-current={i===phase?'step':undefined} onClick={()=>loadCase(i)}>
            <span>{i+1}</span><b>{stages[step.state]}</b><small>{step.action}</small>
          </button></li>)}</ol>
          {portRow && <div className="my-4 border-s-2 border-separator-border ps-4" aria-live="polite">
            <span className="block text-caption-1-semibold text-text-secondary">此刻可向买家说明 · 目的港</span>
            <blockquote className="text-body-medium" lang="en">{portRow.clause}</blockquote>
            <span className="mt-2 block text-caption-1-semibold text-text-primary" data-port-boundary>
              {portRow.proof ? '仅改港可写「已完成」 · 数量仍待确认' : '完成措辞锁定 · 尚无本次改港的执行凭证'}
            </span>
          </div>}
        </section>}
        <div className="sources" id="evidence">
          <Source
            title="客户邮件"
            maxLength={5000}
            text={email}
            quote={row?.emailQuote}
            missing={row?.emailMissing}
            editing={editing === 'email'}
            onEdit={() => edit('email')}
            disabled={busy}
            onChange={(value) => {setProof('');change(setEmail,value)}}
          />
          <Source
            title="订单与仓库记录"
            maxLength={6500}
            text={record}
            quote={row?.recordQuote}
            missing={row?.recordMissing}
            editing={editing === 'record'}
            onEdit={() => edit('record')}
            disabled={busy}
            onChange={(value) => change(setRecord,value)}
          />
        </div>

        <details className="proof-entry" open={Boolean(proof) || undefined}>
          <summary>执行凭证 <span>{proof ? '有录入记录' : '未录入'}</span></summary>
          <p>来源：操作员手动录入，非仓库或承运商系统回传。每条凭证只对应一行请求。</p>
          <label htmlFor="proof">执行记录</label>
          <textarea id="proof" rows={2} placeholder="已执行：粘贴一行对应的客户邮件原句" disabled={busy} maxLength={5008} value={proof} onChange={event=>change(setProof,event.target.value)}/>
          {ledger?.rejection && <p className="missing" role="status">该凭证未匹配唯一一行客户请求，完成措辞仍锁定。</p>}
        </details>
        <div className="desk-actions">
          <button type="button" disabled={busy || !email.trim() || !record.trim()} onClick={analyze}>{busy?'正在核对两侧原文…':'开始 AI 核对'}</button>
          <span role="status">{ledger?.source || (busy?'分析中':'请核对当前邮件与记录')}</span>
        </div>
        {error && <p role="alert">{error}</p>}
        {ledger && <><section className="board" aria-labelledby="board-title">
          <div className="board-head">
            <h2 id="board-title">对应表</h2>
            <p>每行授权一条英文表述。选中一行可回查原文和它在回信里的位置。</p>
          </div>
          <div className="ledger" aria-label="证据对应表">
            <div className="ledger-head" aria-hidden="true">
              <span>事项</span>
              <span>客户邮件</span>
              <span>物流记录</span>
              <span>状态</span>
              <span>找谁确认</span>
            </div>
            {ledger.rows.map((item) => (
              <button
                key={item.id}
                type="button"
                className="line"
                data-report-entry
                aria-pressed={item.id === row.id}
                onClick={() => setActive(item.id)}
              >
                <span>{item.title}</span>
                <span>
                  <small className="mobile-label">客户邮件</small>
                  {item.emailQuote || item.emailMissing || '—'}
                  {item.emailQuote && item.emailMissing && <small>{item.emailMissing}</small>}
                </span>
                <span>
                  <small className="mobile-label">物流记录</small>
                  {item.recordQuote || item.recordMissing || '—'}
                  {item.recordQuote && item.recordMissing && <small>{item.recordMissing}</small>}
                  {item.recordNote && <small>{item.recordNote}</small>}
                </span>
                <span><b className={item.tone}>{item.status}</b></span>
                <span>{item.owner || '—'}</span>
              </button>
            ))}
          </div>
          {row.clause && <div className="clause-focus" data-report-entry>
            <div><span>这一行允许写</span><b>{row.title} · {row.status}</b></div>
            <p lang="en">{row.clause}</p>
            {row.proof && <small>凭证来源：操作员手动录入</small>}
          </div>}
          <div className="review-strip">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="small" disabled={selectedIndex<=0} onClick={()=>setActive(ledger.rows[selectedIndex-1].id)}>上一条</Button>
              <Button variant="secondary" size="small" disabled={selectedIndex>=ledger.rows.length-1} onClick={()=>setActive(ledger.rows[selectedIndex+1].id)}>下一条</Button>
              <a href="#evidence">回看原文 ↑</a>
            </div>
          </div>
        </section>

        <section className="authorized-reply" aria-labelledby="reply-title">
          <div className="reply-head">
            <div><h2 id="reply-title">当前可发回信</h2><p>只组装已授权的句子，待确认事项仍会保留。</p></div>
            <Button variant="secondary" disabled={Boolean(editing) || !ledger.reply} onClick={copyReply}>{copied || '复制授权回信'}</Button>
          </div>
          <ol aria-label="回信从句" aria-live="polite">
            {ledger.rows.filter(item=>item.clause).map(item=><li key={item.id}>
              <button type="button" aria-pressed={item.id===row.id} onClick={()=>setActive(item.id)}>
                <small>{item.title} · {item.status}</small>
                <span lang="en">{item.clause}</span>
              </button>
            </li>)}
          </ol>
          <p className="reply-boundary">{ledger.rows.some(item=>item.proof) ? '完成措辞仅用于有执行凭证的那一项。' : '完成措辞锁定：尚无匹配本次请求的执行凭证。'}</p>
        </section></>}
      </main>
    </div>
  );
}
