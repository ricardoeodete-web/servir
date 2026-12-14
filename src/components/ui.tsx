import React, { useEffect } from 'react';
import type { VolunteerStage } from '../types';
import { avatarHue, cx, initials, stageLabel } from '../lib/utils';
import { Icon } from './Icons';
import { useApp } from '../store/AppStore';

export function Avatar({
  name,
  size = 40,
  className,
  src,
}: {
  name: string;
  size?: number;
  className?: string;
  src?: string;
}) {
  const { state } = useApp();
  const photo = src ?? state.volunteers.find((v) => v.name === name)?.photo;
  const hue = avatarHue(name);
  return (
    <span
      className={cx('avatar', className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        background: `linear-gradient(135deg, hsl(${hue} 78% 63%), hsl(${(hue + 28) % 360} 68% 47%))`,
      }}
      title={name}
    >
      {photo ? <img src={photo} alt={name} className="avatar-img" /> : initials(name)}
    </span>
  );
}

export function AvatarStack({ names, max = 4, size = 30 }: { names: string[]; max?: number; size?: number }) {
  const visible = names.slice(0, max);
  const extra = names.length - visible.length;
  return (
    <span className="avatar-stack">
      {visible.map((name) => (
        <Avatar key={name} name={name} size={size} />
      ))}
      {extra > 0 && (
        <span className="avatar avatar-extra" style={{ width: size, height: size, fontSize: size * 0.34 }}>
          +{extra}
        </span>
      )}
    </span>
  );
}

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={cx('badge', `badge-${tone}`, className)}>
      {dot && <span className="badge-dot" />}
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage: VolunteerStage }) {
  const tone: Tone = stage === 'validado' ? 'success' : stage === 'a_validar' ? 'warning' : 'info';
  return (
    <Badge tone={tone} dot>
      {stageLabel(stage)}
    </Badge>
  );
}

export function Progress({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'success' | 'warning' | 'danger' }) {
  return (
    <span className={cx('progress', `progress-${tone}`)}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = 'brand',
}: {
  icon: string;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'brand' | 'success' | 'warning' | 'info';
}) {
  return (
    <div className="stat-card">
      <span className={cx('stat-icon', `tone-${tone}`)}>
        <Icon name={icon} size={19} />
      </span>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
    </div>
  );
}

export function EmptyState({
  icon = 'sparkles',
  title,
  text,
  action,
}: {
  icon?: string;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={24} />
      </span>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
  className,
  actions,
}: {
  className?: string;
  actions?: React.ReactNode;
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={cx('modal', wide && 'modal-wide', className)} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="modal-head-actions">
            {actions}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
              <Icon name="x" size={18} />
            </button>
          </div>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
  pill = false,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  value: string;
  onChange: (id: string) => void;
  pill?: boolean;
}) {
  return (
    <div className={cx('tabs', pill && 'tabs-pill')} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          className={cx('tab', value === tab.id && 'is-active')}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {typeof tab.count === 'number' && <span className="tab-count">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FilterChip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <button type="button" className={cx('chip', active && 'is-active')} onClick={onClick}>
      {children}
      {typeof count === 'number' && <span className="chip-count">{count}</span>}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="toggle-row">
      <span className="toggle-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={cx('switch', checked && 'is-on')}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </label>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('field', className)}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

export function SongCover({
  title,
  size = 52,
  coverUrl,
  rounded = 14,
}: {
  title: string;
  size?: number;
  coverUrl?: string;
  rounded?: number;
}) {
  const hue = avatarHue(title + 'song');
  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt=""
        className="song-cover"
        style={{ width: size, height: size, borderRadius: rounded }}
      />
    );
  }
  return (
    <span
      className="song-cover song-cover-fallback"
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        background: `linear-gradient(140deg, hsl(${hue} 70% 58%), hsl(${(hue + 40) % 360} 65% 38%))`,
        fontSize: size * 0.4,
      }}
    >
      <Icon name="music" size={size * 0.44} />
    </span>
  );
}

export function PageHead({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
