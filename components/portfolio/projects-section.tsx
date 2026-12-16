'use client';
/* oxlint-disable next/no-img-element -- Project previews are lazy, precompressed media with deliberate object-position crops. */

import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  GitBranch,
  Sparkles,
  X,
} from 'lucide-react';

import { siteConfig, type SocialLink } from '@/lib/site-config';
import { inkSoundscape } from '@/lib/ink-soundscape';
import { useSocials } from '@/hooks/use-socials';
import { socialIconFor } from './social-icons';

type Project = (typeof siteConfig.projects)[number];

const projectMarks = ['業', '機', '遊', '鏡'] as const;
const HEADING_WORDS = ['Scrolls', 'under', 'seal.'];
const CONTACT_PRIORITY = new Map<string, number>([
  ['email', 0],
  ['discord', 1],
  ['telegram', 2],
  ['facebook', 3],
  ['github', 4],
  ['zalo', 5],
]);

function pickContactLinks(socials: SocialLink[]): SocialLink[] {
  return [...socials]
    .filter((entry) => entry.type !== 'onlyfans')
    .sort(
      (a, b) =>
        (CONTACT_PRIORITY.get(a.type) ?? 20) -
        (CONTACT_PRIORITY.get(b.type) ?? 20),
    )
    .slice(0, 3);
}

function ProjectCard({ project, index, onOpen }: { project: Project; index: number; onOpen: () => void }) {
  const cardRef = useRef<HTMLElement>(null);

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    cardRef.current.style.setProperty('--card-x', `${x.toFixed(0)}px`);
    cardRef.current.style.setProperty('--card-y', `${y.toFixed(0)}px`);
    cardRef.current.style.setProperty('--tilt-x', `${(-ny * 6).toFixed(2)}deg`);
    cardRef.current.style.setProperty('--tilt-y', `${(nx * 6).toFixed(2)}deg`);
    cardRef.current.style.setProperty('--img-x', `${(-nx * 14).toFixed(1)}px`);
    cardRef.current.style.setProperty('--img-y', `${(-ny * 10).toFixed(1)}px`);
  };

  const resetTilt = () => {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty('--tilt-x', '0deg');
    cardRef.current.style.setProperty('--tilt-y', '0deg');
    cardRef.current.style.setProperty('--img-x', '0px');
    cardRef.current.style.setProperty('--img-y', '0px');
  };

  return (
    <article
      ref={cardRef}
      className={`project-card scene-reveal project-${index + 1}`}
    >
      <button
        type="button"
        className="project-card-button"
        onClick={onOpen}
        aria-label={`Open ${project.name} details`}
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        onBlur={resetTilt}
      >
        <div className="project-media">
          <img src={project.thumbnail} alt="" width="1200" height="750" loading="lazy" />
          <span className="project-media-wash" />
          <span className="project-mark" aria-hidden="true">{projectMarks[index % projectMarks.length]}</span>
          <span className="project-number">0{index + 1}</span>
          <span className="project-preview-label">
            <Sparkles aria-hidden="true" /> UNFURL SCROLL
          </span>
        </div>

        <div className="project-copy">
          <p>{project.type}</p>
          <div className="project-title-row">
            <h3>{project.name}</h3>
            <ArrowUpRight aria-hidden="true" />
          </div>
          <p className="project-description">{project.description}</p>
          <ul aria-label="Technology stack">
            {project.stack.map((tech) => <li key={tech}>{tech}</li>)}
          </ul>
        </div>
      </button>
      <span className="animated-ink-border" aria-hidden="true" />
    </article>
  );
}

function ProjectDetails({
  index,
  closing,
  contacts,
  onClose,
  onStep,
}: {
  index: number | null;
  closing: boolean;
  contacts: SocialLink[];
  onClose: () => void;
  onStep: (delta: -1 | 1) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const project = index !== null ? siteConfig.projects[index] : null;
  const total = siteConfig.projects.length;
  const isOpen = index !== null;

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>('button, a')?.focus());
    return () => {
      cancelAnimationFrame(frame);
      previousFocus?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (index === null) return;

    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onStep(-1);
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onStep(1);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', keepFocusInside);
    return () => {
      document.removeEventListener('keydown', keepFocusInside);
    };
  }, [index, onClose, onStep]);

  if (!project || index === null || typeof document === 'undefined') return null;

  const portalTarget =
    document.querySelector('.portfolio-experience') ?? document.body;

  return createPortal(
    <div className="project-modal-layer" data-closing={closing ? 'true' : 'false'}>
      <button type="button" className="project-modal-scrim" onClick={onClose} aria-label="Close project details" />
      <dialog
        ref={dialogRef}
        open
        className="project-dialog"
        data-closing={closing ? 'true' : 'false'}
        aria-labelledby="project-dialog-title"
        aria-describedby="project-dialog-description"
      >
        <span className="dialog-sheet-handle" aria-hidden="true" />
        <button type="button" className="project-dialog-close" onClick={onClose} aria-label="Close project details">
          <X aria-hidden="true" />
        </button>
        <div className="dialog-art" aria-hidden="true">
          <img key={project.id} src={project.thumbnail} alt="" width="1200" height="750" />
          <span />
          <b className="dialog-art-mark">{projectMarks[index % projectMarks.length]}</b>
        </div>
        <div key={project.id} className="dialog-copy">
          <header>
            <p className="dialog-kicker">0{index + 1} / 0{total} · {project.type}</p>
            <h2 id="project-dialog-title" className="project-dialog-title">{project.name}</h2>
            <p id="project-dialog-description" className="project-dialog-description">{project.longDescription}</p>
          </header>
          <div className="project-facts">
            <div><span>ROLE</span><p>{project.role}</p></div>
            <div><span>RESULT</span><p>{project.result}</p></div>
          </div>
          <ul className="dialog-stack" aria-label="Technologies used">
            {project.stack.map((tech) => <li key={tech}>{tech}</li>)}
          </ul>
          {project.github || project.demo ? (
            <div className="project-actions">
              {project.github ? <a href={project.github} target="_blank" rel="noreferrer"><GitBranch /> GitHub</a> : null}
              {project.demo ? <a href={project.demo} target="_blank" rel="noreferrer"><ExternalLink /> Live demo</a> : null}
            </div>
          ) : (
            <div className="project-private-cta">
              <p className="project-private">Sealed scroll · Reach out to chat</p>
              {contacts.length ? (
                <div className="project-contact-pills" aria-label="Contact channels">
                  {contacts.map((contact) => {
                    const external = contact.url.startsWith('http');
                    return (
                      <a
                        key={`${contact.type}-${contact.url}`}
                        href={contact.url}
                        target={external ? '_blank' : undefined}
                        rel={external ? 'noreferrer' : undefined}
                      >
                        {socialIconFor(contact.type)}
                        <span>{contact.label ?? contact.type}</span>
                      </a>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}

          <nav className="dialog-pager" aria-label="Browse project studies">
            <button
              type="button"
              onClick={() => onStep(-1)}
              aria-label="Previous project"
            >
              <ArrowLeft aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="dialog-pager-count" aria-hidden="true">
              0{index + 1} <i>/</i> 0{total}
            </span>
            <button
              type="button"
              onClick={() => onStep(1)}
              aria-label="Next project"
            >
              <span>Next</span>
              <ArrowRight aria-hidden="true" />
            </button>
          </nav>
        </div>
      </dialog>
    </div>,
    portalTarget,
  );
}

export function ProjectsSection({ current }: { current: boolean }) {
  const socials = useSocials();
  const contacts = pickContactLinks(socials);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const openProject = useCallback((index: number) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setClosing(false);
    setSelectedIndex(index);
    inkSoundscape.playScrollOpen();
  }, []);

  const closeProject = useCallback(() => {
    if (closing || selectedIndex === null) return;
    inkSoundscape.playScrollClose();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setSelectedIndex(null);
      return;
    }
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setClosing(false);
      setSelectedIndex(null);
    }, 240);
  }, [closing, selectedIndex]);

  const stepProject = useCallback((delta: -1 | 1) => {
    inkSoundscape.playPageTurn(delta);
    setSelectedIndex((prev) => {
      if (prev === null) return prev;
      const total = siteConfig.projects.length;
      return (prev + delta + total) % total;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const primaryContact = contacts[0] ?? null;

  return (
    <>
      <section
        className={`scene projects-section ${current ? 'is-current' : ''}`}
        data-scene="projects"
        aria-labelledby="projects-heading"
        aria-hidden={!current}
      >
        <div className="section-heading projects-heading scene-reveal">
          <p><span>04</span> 藏卷 · SELECTED SCROLLS</p>
          <h2 id="projects-heading" className="kinetic-heading">
            {HEADING_WORDS.map((word, index) => (
              <span key={word} className="word-mask">
                <span className="word-inner" style={{ '--word-i': index } as CSSProperties}>
                  {word}
                </span>
              </span>
            ))}
          </h2>
          <p className="section-intro">Four modest records from work and after-hours tinkering—kept brief, as most rest quietly under seal or stay private.</p>
        </div>

        <div className="project-grid" data-native-scroll>
          {siteConfig.projects.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} onOpen={() => openProject(index)} />
          ))}
        </div>

        <div className="projects-footer-bar scene-reveal">
          {primaryContact ? (
            <a
              className="projects-contact-cta"
              href={primaryContact.url}
              target={primaryContact.url.startsWith('http') ? '_blank' : undefined}
              rel={primaryContact.url.startsWith('http') ? 'noreferrer' : undefined}
            >
              <i aria-hidden="true" />
              <span>SEND A LETTER · INQUIRE</span>
              <ArrowUpRight aria-hidden="true" />
            </a>
          ) : null}
          <p className="projects-footnote" aria-hidden="true">
            2024 — 2026 · 墨跡 · WORK & QUIET STUDIES
          </p>
        </div>
      </section>

      <ProjectDetails
        index={selectedIndex}
        closing={closing}
        contacts={contacts}
        onClose={closeProject}
        onStep={stepProject}
      />
    </>
  );
}
