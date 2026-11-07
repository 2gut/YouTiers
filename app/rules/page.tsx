import { Clock3, ShieldAlert, VolumeX } from 'lucide-react';
import { Footer, Header } from '@/components/Site';
import { ruleSections } from '@/lib/rules';

function Penalty({ label, duration, kind }: { label: string; duration?: string; kind?: string }) {
  const Icon = kind === 'mute' ? VolumeX : Clock3;
  return <span className={`rule-penalty rule-penalty-${kind || 'restriction'}`}>
    {kind !== 'blacklist' && <Icon size={13} aria-hidden="true"/>}
    <span>{label}{duration ? `: ${duration}` : ''}</span>
  </span>;
}

export default function RulesPage() {
  return <><Header/><main className="rules-page">
    <section className="rules-hero"><div className="container rules-hero-content">
      <div className="eyebrow"><ShieldAlert size={15}/> ПУНКТЫ И НАКАЗАНИЯ</div>
      <h1>Правила <span>YouTiers</span></h1>
      <p>Правила проекта и меры ответственности за нарушения.</p>
    </div></section>
    <div className="container rules-content">
      <nav className="rules-index" aria-label="Разделы правил">{ruleSections.map(section=><a href={`#section-${section.number}`} key={section.number}><span>Раздел {section.number}</span>{section.title}</a>)}</nav>
      {ruleSections.map(section=><section className="rules-section" id={`section-${section.number}`} key={section.number}>
        <header className="rules-section-heading"><span>Раздел {section.number}</span><h2>{section.title}</h2><b>{String(section.rules.length).padStart(2,'0')} ПУНКТОВ</b></header>
        {section.notice&&<aside className="rules-notice"><ShieldAlert size={18}/><div><strong>Важное примечание · Условия действия привилегий «Медиа»</strong><p>{section.notice}</p></div></aside>}
        <div className="rules-list">{section.rules.map(rule=><article className="rule-card" id={`rule-${rule.number.replaceAll('.','-')}`} key={rule.number}>
          <span className="rule-number">{rule.number}</span>
          <div className="rule-body"><h3>{rule.title}</h3>{rule.description&&<p>{rule.description}</p>}{rule.penalties&&<div className="rule-penalties">{rule.penalties.map((penalty,index)=><Penalty key={`${rule.number}-${index}`} {...penalty}/>)}</div>}</div>
          {rule.penalties&&<span className="rule-type">{rule.penalties.map(item=>item.label).join(' + ')}</span>}
        </article>)}</div>
      </section>)}
      <p className="rules-footer-note">Соблюдение правил необходимо для участия в тестах, турнирах и рейтингах YouTiers.</p>
    </div>
  </main><Footer/></>;
}
