/* oxlint-disable next/no-img-element -- These precompressed transparent WebP layers intentionally share one cached source. */
'use client';

import { siteConfig } from '@/lib/site-config';
import type { RenderQuality } from '@/hooks/use-performance-quality';
import { DragonCanvas } from './dragon-canvas';

export function DragonOrbit({
  quality,
  active,
  revealed,
}: {
  quality: RenderQuality;
  active: boolean;
  revealed: boolean;
}) {
  return (
    <div className="dragon-orbit" aria-hidden="true">
      <DragonCanvas
        src={siteConfig.profile.dragonArtwork}
        quality={quality}
        active={active}
        revealed={revealed}
      />
      <div className="avatar-ink-splash" />
      <figure className="profile-avatar">
        {siteConfig.profile.avatar ? (
          <img
            className="profile-avatar-image"
            src={siteConfig.profile.avatar}
            alt=""
            width={512}
            height={512}
          />
        ) : (
          <span>{siteConfig.profile.initials}</span>
        )}
        <i />
        <figcaption className="sr-only">
          Portrait of {siteConfig.profile.name}
        </figcaption>
      </figure>
      <span className="dragon-breath" />
      <span className="dragon-fleck dragon-fleck-one" />
      <span className="dragon-fleck dragon-fleck-two" />
      <span className="dragon-fleck dragon-fleck-three" />
    </div>
  );
}
