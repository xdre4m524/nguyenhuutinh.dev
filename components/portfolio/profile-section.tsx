'use client';

import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useRef } from 'react';

import { siteConfig, type SocialType } from '@/lib/site-config';
import type { RenderQuality } from '@/hooks/use-performance-quality';
import { useSocials } from '@/hooks/use-socials';
import { DragonOrbit } from './dragon-scene';
import { socialIconFor } from './social-icons';

const catalogLabels = new Map<SocialType, string>(
  siteConfig.socialCatalog.map(
    (entry) =>
      [entry.type as SocialType, entry.label] as [SocialType, string],
  ),
);

const INSCRIPTION_GLYPHS = Array.from('心有猛龍 · 細嗅薔薇');
const NAME_WORDS = siteConfig.profile.name.split(' ');

function MagneticSocialLink({
  href,
  label,
  type,
}: {
  href: string;
  label: string;
  type: SocialType;
}) {
  const ref = useRef<HTMLAnchorElement>(null);

  const handleMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) * 0.24;
    const y = (event.clientY - rect.top - rect.height / 2) * 0.24;
    ref.current.style.setProperty('--mag-x', `${x.toFixed(1)}px`);
    ref.current.style.setProperty('--mag-y', `${y.toFixed(1)}px`);
  };

  const reset = () => {
    if (!ref.current) return;
    ref.current.style.setProperty('--mag-x', '0px');
    ref.current.style.setProperty('--mag-y', '0px');
  };

  const external = href.startsWith('http');

  return (
    <a
      ref={ref}
      className="social-link profile-reveal"
      href={href}
      aria-label={label}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      onBlur={reset}
    >
      {socialIconFor(type)}
      <span>{label}</span>
    </a>
  );
}

export function ProfileSection({
  current,
  quality,
  revealed,
}: {
  current: boolean;
  quality: RenderQuality;
  revealed: boolean;
}) {
  const socials = useSocials();

  return (
    <section
      className={`scene profile-section ${current ? 'is-current' : ''} ${revealed ? 'is-revealed' : ''}`}
      data-scene="profile"
      aria-labelledby="profile-heading"
      aria-hidden={!current}
    >
      <p className="vertical-inscription profile-reveal" aria-hidden="true">
        {INSCRIPTION_GLYPHS.map((glyph, index) => (
          <span
            key={`${glyph}-${index}`}
            className="inscription-char"
            style={{ '--char-i': index } as CSSProperties}
          >
            {glyph}
          </span>
        ))}
      </p>

      <div className="profile-composition">
        <div className="dragon-wrap">
          <DragonOrbit
            quality={quality}
            active={current}
            revealed={revealed}
          />
        </div>

        <div className="profile-content">
          <p className="section-kicker profile-reveal">
            墨客 · DEVELOPER · VIET NAM
          </p>
          <h1 id="profile-heading" className="profile-reveal kinetic-heading">
            {NAME_WORDS.map((word, index) => (
              <span key={`${word}-${index}`} className="word-mask">
                <span
                  className="word-inner"
                  style={{ '--word-i': index } as CSSProperties}
                >
                  {word}
                </span>
              </span>
            ))}
          </h1>
          <p className="profile-nickname profile-reveal">
            <span>{siteConfig.profile.nickname}</span>
            <i className="nickname-seal" aria-hidden="true">墨</i>
          </p>
          <p className="profile-description profile-reveal">
            {siteConfig.profile.description}
          </p>
          {socials.length ? (
            <nav className="social-links" aria-label="Social links">
              {socials.map((social, index) => (
                <MagneticSocialLink
                  key={`${social.type}-${social.url}-${index}`}
                  href={social.url}
                  label={
                    social.label ?? catalogLabels.get(social.type) ?? 'Link'
                  }
                  type={social.type}
                />
              ))}
            </nav>
          ) : null}
        </div>
      </div>

      <div className="gesture-hint profile-reveal" aria-hidden="true">
        <i />
        <span>SCROLL TO UNFURL</span>
      </div>
    </section>
  );
}
