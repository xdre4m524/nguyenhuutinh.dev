'use client';

import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';

import { inkSoundscape } from '@/lib/ink-soundscape';
import { siteConfig } from '@/lib/site-config';

const HEADING_WORDS = ['Crafts', 'in', 'ink.'];

// Approximate bearing angles (deg) from the center `術` seal toward each card
// in the 2x3 grid so the seal subtly aligns its light toward the focused card.
const SPINE_ANGLES = [-135, -45, 180, 0, 135, 45] as const;

export function SkillsSection({ current }: { current: boolean }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    let activeCard: HTMLElement | null = null;

    const resetCard = (card: HTMLElement | null) => {
      if (!card) return;
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.setProperty('--sheen-x', '50%');
      card.style.setProperty('--sheen-y', '30%');
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const card =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('.skill-card')
          : null;

      if (card !== activeCard) {
        resetCard(activeCard);
        activeCard = card;
        const idx = card ? Number(card.dataset.skillIndex) : Number.NaN;
        if (Number.isFinite(idx)) {
          setActiveIndex(idx);
          inkSoundscape.playBambooTap(idx);
        } else {
          setActiveIndex(null);
        }
      }

      if (!card) return;
      const rect = card.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.setProperty('--tilt-x', `${(-ny * 6.5).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(nx * 6.5).toFixed(2)}deg`);
      card.style.setProperty('--sheen-x', `${((nx + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--sheen-y', `${((ny + 0.5) * 100).toFixed(1)}%`);
    };

    const onPointerLeave = () => {
      resetCard(activeCard);
      activeCard = null;
      setActiveIndex(null);
    };

    grid.addEventListener('pointermove', onPointerMove, { passive: true });
    grid.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      grid.removeEventListener('pointermove', onPointerMove);
      grid.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <section
      className={`scene skills-section ${current ? 'is-current' : ''}`}
      data-scene="skills"
      aria-labelledby="skills-heading"
      aria-hidden={!current}
    >
      <div className="section-heading skills-heading scene-reveal">
        <p>
          <span>03</span> 修習 · THE PRACTICE
        </p>
        <h2 id="skills-heading" className="kinetic-heading">
          {HEADING_WORDS.map((word, index) => (
            <span key={word} className="word-mask">
              <span
                className="word-inner"
                style={{ '--word-i': index } as CSSProperties}
              >
                {word}
              </span>
            </span>
          ))}
        </h2>
        <p className="section-intro">
          Nothing mystical—just the brushes, languages, and foundations I
          practice with each day across work and quiet side studies.
        </p>
      </div>

      <div className="skills-composition" data-native-scroll>
        <div
          className={`skill-spine ${activeIndex !== null ? 'is-focused' : ''}`}
          style={
            {
              '--spine-angle': `${activeIndex !== null ? SPINE_ANGLES[activeIndex % SPINE_ANGLES.length] : 0}deg`,
            } as CSSProperties
          }
          aria-hidden="true"
        >
          <span>
            {activeIndex !== null
              ? (siteConfig.skills[activeIndex]?.index ?? '術')
              : '術'}
          </span>
          <i />
          <small>
            {activeIndex !== null
              ? (siteConfig.skills[activeIndex]?.category.toUpperCase() ??
                'INK / CODE / SERVERS')
              : 'INK / CODE / SERVERS'}
          </small>
        </div>

        <div
          ref={gridRef}
          className={`skills-grid ${activeIndex !== null ? 'has-focus' : ''}`}
        >
          {siteConfig.skills.map((group, groupIndex) => (
            <article
              className={`skill-card scene-reveal ${activeIndex === groupIndex ? 'is-active' : ''}`}
              key={group.category}
              data-skill-index={groupIndex}
              style={{ '--skill-order': groupIndex } as CSSProperties}
            >
              <span className="skill-index" aria-hidden="true">
                {group.index}
              </span>
              <div>
                <h3>{group.category}</h3>
                <p>{group.description}</p>
              </div>
              <ul aria-label={`${group.category} skills`}>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <span className="skill-ink" aria-hidden="true" />
            </article>
          ))}
        </div>
      </div>

      <p className="skills-footnote scene-reveal" aria-hidden="true">
        六藝 · SIX FIELDS OF DAILY PRACTICE
      </p>
    </section>
  );
}
