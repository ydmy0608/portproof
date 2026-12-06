'use client';

import { useRef, useState } from 'react';
import { cases, example } from './cases';
import { usePortMotion } from './motion';
import { Tabs,TabList,Tab,TabPanel } from '@/components/base/tabs/tabs';

function Icon({ type, size = 18 }) {
  const paths = {
    arrow: 'M4 12h15 M14 6l6 6-6 6',
    copy: 'M8 8h12v13H8z M4 16V3h13',
    compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 8l2.2 5.2L12 16l-2.2-2.8Z',
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[type]} />
    </svg>
  );
}

function Marked({ text, issues }) {
  let parts = [{ text }];
  for (const { quote } of issues) {
    parts = parts.flatMap((part) => {
      if (part.mark || !quote) return [part];
      return part.text.split(quote).flatMap((chunk, index) => (index ? [{ text: quote, mark: true }, { text: chunk }] : [{ text: chunk }]));
    });
  }
  return parts.map((part, index) => (part.mark ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>));
}

function scrollToBench() {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  document.getElementById('bench')?.scrollIntoView({ behavior: motion, block: 'start' });
}

export default function Page() {
  const [active, setActive] = useState(0);
  const [draft, setDraft] = useState(cases[0].draft);
  const [facts, setFacts] = useState(cases[0].facts);
  const [report, setReport] = useState(example(cases[0]));
  const [source, setSource] = useState('示例解读');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revised, setRevised] = useState(false);
  const [copied, setCopied] = useState('');
  const help = useRef(null);
  const output = useRef(null);
  const editor = useRef(null);
  const page = useRef(null);
  usePortMotion(page, report, revised);

  function load(index, scroll = false) {
    setActive(index);
    setDraft(cases[index]?.draft || '');
    setFacts(cases[index]?.facts || '');
    setReport(index < 0 ? null : example(cases[index]));
    setSource('示例解读');
    setRevised(false);
    setCopied('');
    setError('');
    if (index < 0) editor.current?.focus();
    if (scroll) scrollToBench();
  }

  function edit(setter, value) {
    setter(value);
    setActive(-1);
    setReport(null);
    setCopied('');
    setError('');
    setRevised(false);
  }

  async function run() {
    setBusy(true);
    setError('');
    setCopied('');
    setReport(null);
    setRevised(false);
    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft, facts }),
      });
      const body = await response.json();
      if (!response.ok) throw Error(body.error);
      setReport(body);
      setSource(body.source || '实时 AI 校对');
      if (window.innerWidth < 860) output.current?.scrollIntoView({ block: 'start' });
    } catch (cause) {
      setError(cause.message || '连接失败，请重试');
    } finally {
      setBusy(false);
    }
  }

  async function copyRewrite() {
    if (!revised) setRevised(true);
    try {
      await navigator.clipboard.writeText(revised === 'soft' ? report.soft : report.rewrite);
      setCopied('已复制英文改稿');
    } catch {
      setCopied('请选中改稿后手动复制');
    }
  }

  return (
    <div className="page dark" id="top" ref={page}>
      <a className="skip" href="#bench">跳到校对台</a>
      <header className="top">
        <a className="brand" href="#top">
          <span className="mark" aria-hidden="true" />
          <span>
            <strong>交付校对</strong>
            <small>PortProof</small>
          </span>
        </a>
        <nav className="nav-pill" aria-label="页面">
          <a href="#bench">校对台</a>
          <a className="jump" href="/desk">变更核对</a>
          <button type="button" onClick={() => help.current.showModal()}>使用指南</button>
        </nav>
        <a className="btn brass" href="#bench">开始校对</a>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-scene" aria-hidden="true" />
        <div className="hero-copy" data-arrive>
          <p className="eyebrow">知乎黑客松 · AI × 出海</p>
          <h1 id="hero-title">PortProof</h1>
          <p className="zh-name">交付校对</p>
          <p className="lede">把买家的变更要求和订单记录放到一起。每一项承诺，都能点回原文核对。</p>
          <div className="hero-actions">
            <a className="btn brass" href="/desk">核对订单变更 <Icon type="arrow" /></a>
            <button className="btn ghost" type="button" disabled={busy} onClick={() => load(0, true)}>试用消息预检</button>
          </div>
        </div>
        <a className="hero-case" data-arrive href="/desk">
          <div className="hero-case-top"><b>目的港变更</b><span>待承运商确认</span></div>
          <p><small>客户邮件</small><span>“Could you change the destination port for order A125 from Hamburg to Rotterdam and ship 40 cartons?”</span></p>
          <p><small>订舱记录</small><span>目的港仍是汉堡。承运商尚未接受鹿特丹，本次箱数待核实。</span></p>
          <div className="hero-case-foot">查看证据对应表 <Icon type="arrow" /></div>
        </a>
      </section>

      <main id="bench">
        <div className="bench-head">
          <div>
            <h2>校对台</h2>
            <p>先放入准备发送的英文，再写已确认的履约事实。<br/><a href="/desk">有客户邮件和仓库记录？进入变更核对台 →</a></p>
          </div>
          <div className="scenes" role="toolbar" aria-label="载入场景">
            {cases.map((item, index) => (
              <button key={item.name} type="button" disabled={busy} aria-pressed={active === index} onClick={() => load(index)}>
                <b>{item.name}</b>
                <small>{item.tag}</small>
              </button>
            ))}
            <button className="custom" type="button" disabled={busy} aria-pressed={active < 0} onClick={() => load(-1)}>
              <b>自定义</b>
              <small>自己的草稿</small>
            </button>
          </div>
        </div>

        <div className="grid">
          <section className="sheet" aria-labelledby="draft-title">
            <div className="sheet-head">
              <h2 id="draft-title">待发消息</h2>
              <span>{draft.trim() ? `${draft.trim().length} 字` : '尚未填写'}</span>
            </div>
            <div className="sheet-body">
              <label htmlFor="draft">客户消息草稿 <small>英文</small></label>
              <textarea id="draft" ref={editor} disabled={busy} maxLength={4000} value={draft} placeholder="粘贴准备发给客户的英文消息…" onChange={(event) => edit(setDraft, event.target.value)} />
              <label htmlFor="facts">已确认的履约事实 <small>中文或英文</small></label>
              <textarea id="facts" disabled={busy} maxLength={2000} value={facts} placeholder="只写已经确认的数量、库存、发货或到货状态。未知的部分请注明待确认。" onChange={(event) => edit(setFacts, event.target.value)} />
              <button className="btn brass wide" type="button" disabled={busy || !draft.trim() || !facts.trim()} onClick={run}>
                {busy ? '正在核对履约事实…' : '开始 AI 校对'}
                {!busy && <Icon type="arrow" />}
              </button>
              {error && <p className="alert" role="alert">{error}</p>}
            </div>
          </section>

          <section className="sheet report" ref={output} aria-live="polite" aria-labelledby="report-title">
            <div className="sheet-head">
              <h2 id="report-title">校对报告</h2>
              {report && <span className={source === '实时 AI 校对' ? 'badge live' : 'badge'}>{source}</span>}
              {busy && <span className="badge">正在校对</span>}
              {!report && !busy && <span className="badge">等待输入</span>}
            </div>
            <div className="sheet-body">
              {busy && (
                <div className="pending" role="status">
                  <p>正在对照仓库事实，检查有没有写过头的承诺。</p>
                  <div className="bones" aria-hidden="true"><i /><i /><i /></div>
                </div>
              )}
              {!busy && report && (
                <>
                  <p className={report.issues.length ? 'status warn' : 'status ok'}>
                    {report.issues.length ? `发现 ${report.issues.length} 处可能让买家误解的承诺` : '未发现与已确认事实冲突的承诺'}
                  </p>
                  <Tabs aria-label="英文对照" selectedKey={revised === 'soft' ? 'soft' : revised ? 'strict' : 'original'} onSelectionChange={(key)=>{setRevised(key==='soft'?'soft':key==='strict');setCopied('')}}>
                    <TabList aria-label="英文对照">
                      <Tab id="original">原稿</Tab>
                      <Tab id="strict">{report.soft?'严守边界':'建议改稿'}</Tab>
                      {report.soft && <Tab id="soft">委婉缓冲</Tab>}
                    </TabList>
                    <TabPanel id="original"><blockquote data-evidence><Marked text={draft} issues={report.issues}/></blockquote></TabPanel>
                    <TabPanel id="strict"><blockquote>{report.rewrite}</blockquote></TabPanel>
                    {report.soft && <TabPanel id="soft"><blockquote>{report.soft}</blockquote></TabPanel>}
                  </Tabs>
                  <div className="pair" data-report-entry>
                    <div>
                      <h3>买家读原稿</h3>
                      <p>{report.before}</p>
                    </div>
                    <div className="safe">
                      <h3>买家读改稿</h3>
                      <p>{report.after}</p>
                    </div>
                  </div>
                  {report.issues.map((issue, index) => (
                    <details key={`${issue.quote}-${index}`} open>
                      <summary>{issue.label || '核对依据'}{!issue.quote && ' · 未能定位原句'}{report.issues.length > 1 ? ` · ${index + 1}` : ''}</summary>
                      <p>{issue.reason}</p>
                    </details>
                  ))}
                  <button className="btn ghost copy" type="button" onClick={copyRewrite}>
                    <Icon type="copy" size={16} />
                    {copied || '复制英文改稿'}
                  </button>
                </>
              )}
              {!busy && !report && (
                <div className="empty">
                  <p className="empty-quote">We can deliver all 80 chairs in two weeks.</p>
                  <p>这句会把「预计两周内发货」说成「两周内送达」。填好左边两项后，这里会并排显示买家的两种理解。</p>
                </div>
              )}
            </div>
          </section>
        </div>
        <footer>
          <b>PortProof</b>
          <span>交付校对 · 发给海外客户之前的履约预检</span>
        </footer>
      </main>

      <dialog ref={help}>
        <p className="eyebrow">怎么用</p>
        <h2>发出去之前，先过一遍事实</h2>
        <ol>
          <li>载入一个场景，或选择「自定义」，粘贴准备发送的英文。</li>
          <li>只填写仓库、库存和承运商已经确认的事实。还没确认的，写明待确认。</li>
          <li>开始 AI 校对。先看买家读原稿和读改稿的差别，再复制英文。</li>
        </ol>
        <p>刚载入场景时，报告标为「示例解读」，那是预先写好的说明，还没有调用模型。按下校对之后，草稿和事实会送到服务端分析，报告改为「实时 AI 校对」。</p>
        <button className="btn brass" type="button" onClick={() => help.current.close()}>知道了</button>
      </dialog>
    </div>
  );
}
