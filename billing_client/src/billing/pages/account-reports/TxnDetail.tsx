import React, { useEffect } from 'react';
import './TxnDetail.css';

type BackProps = { onClose: () => void; children: React.ReactNode };

export const TxnDetailBack: React.FC<BackProps> = ({ onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="txd-back" onClick={onClose} role="presentation">
      {children}
    </div>
  );
};

type SheetProps = {
  kicker: string;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeClass?: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

export const TxnDetailSheet: React.FC<SheetProps> = ({
  kicker, title, subtitle, badge, badgeClass, wide, onClose, children,
}) => (
  <div className={`txd-sheet ${wide ? '' : 'compact'}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
    <div className="txd-head">
      <div>
        <div className="txd-kicker">{kicker}</div>
        <h3 className="txd-title">{title}</h3>
        {subtitle ? <div className="txd-sub">{subtitle}</div> : null}
      </div>
      <div className="txd-head-side">
        {badge ? <span className={`txd-badge ${badgeClass || ''}`}>{badge}</span> : null}
        <button className="txd-close" type="button" onClick={onClose} aria-label="Close">
          <i className="fas fa-times" />
        </button>
      </div>
    </div>
    <div className="txd-body">{children}</div>
  </div>
);

type Fact = { label: string; value?: React.ReactNode; hide?: boolean };

export const TxnFacts: React.FC<{ items: Fact[] }> = ({ items }) => {
  const shown = items.filter((item) => !item.hide && item.value != null && item.value !== '' && item.value !== '—');
  if (!shown.length) return null;
  return (
    <div className="txd-facts">
      {shown.map((item) => (
        <div className="txd-fact" key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
};

type Tot = { label: string; value: React.ReactNode; tone?: 'due' | 'ok' | 'pay' };

export const TxnTotals: React.FC<{ items: Tot[] }> = ({ items }) => {
  if (!items.length) return null;
  return (
    <div className="txd-totals">
      {items.map((item) => (
        <div className={`txd-tot ${item.tone || ''}`} key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
};

export const TxnSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="txd-section">
    <div className="txd-section-h">{title}</div>
    {children}
  </div>
);
