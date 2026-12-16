export const siteConfig = {
  profile: {
    name: 'Nguyen Huu Tinh',
    nickname: 'xDre4m524',
    initials: 'NT',
    avatar: '/assets/nguyenhuutinh_inkdragon.webp' as string | null,
    dragonArtwork: '/assets/dragon-chinese-ink.webp',
    description:
      'A quiet wanderer of code from Viet Nam—learning stroke by stroke across web ERP systems, Python scripts, old game servers, and the Linux servers beneath.',
    location: 'Việt Nam',
  },
  // Default / fallback social links. These can be overridden at runtime by
  // /config/socials.json (edit that one file on your host—no rebuild needed).
  // Use /editor to pick a type, paste a link, and export the JSON.
  socials: [] as SocialLink[],
  // Catalog of link types the editor offers. `icon` maps to lib/social-icons.
  socialCatalog: [
    { type: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/username' },
    { type: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@username' },
    { type: 'discord', label: 'Discord', placeholder: 'https://discord.com/users/id' },
    { type: 'onlyfans', label: 'OnlyFans', placeholder: 'https://onlyfans.com/username' },
    { type: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
    { type: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
    { type: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
    { type: 'twitter', label: 'X / Twitter', placeholder: 'https://x.com/username' },
    { type: 'telegram', label: 'Telegram', placeholder: 'https://t.me/username' },
    { type: 'zalo', label: 'Zalo', placeholder: 'https://zalo.me/number' },
    { type: 'email', label: 'Email', placeholder: 'you@domain.com' },
    { type: 'website', label: 'Website', placeholder: 'https://your-domain.com' },
    { type: 'custom', label: 'Custom', placeholder: 'https://any-link.com' },
  ],
  background: {
    fallbackImage: '/assets/ink-mountains.webp',
    scenes: {
      profile: '/assets/ink-mountains.webp',
      journey: '/assets/bg-journey.webp',
      skills: '/assets/bg-skills.webp',
      projects: '/assets/bg-projects.webp',
    },
  },
  audio: {
    enabled: true,
  },
  effects: {
    active: ['blackAndWhite', 'chineseInk', 'smoke', 'filmGrain', 'vignette'],
    intensity: { filmGrain: 0.16, smoke: 0.66, ink: 0.74, vignette: 0.8, contrast: 1.08 },
    available: ['none', 'blackAndWhite', 'filmGrain', 'oldFilm', 'vhs', 'rain', 'heavyRain', 'snow', 'dust', 'fog', 'chineseInk', 'smoke', 'scanlines', 'crt', 'chromaticAberration', 'glitch', 'vignette', 'noise', 'lightLeak', 'blur', 'dream', 'dark', 'highContrast', 'neon', 'retro', 'vintage'],
  },
  performance: {
    preferredQuality: 'auto',
    maxDevicePixelRatio: 1.75,
    mobileParticleMultiplier: 0.46,
  },
  // The path: humble cultivation milestones in ink.
  journey: [
    {
      index: '起',
      period: '2018 — 2020',
      kind: 'Self-taught',
      title: 'First Brushstroke',
      place: 'On my own',
      description:
        'Opened my first blank C++ file out of simple curiosity—tracing how online games breathe beneath the screen and testing small memory tools along the way.',
    },
    {
      index: '學',
      period: '2019 — 2022',
      kind: 'Education',
      title: 'Quiet Study',
      place: 'Tuy Phuoc 2 High School',
      description:
        'Books and classes by daylight, lantern-lit coding by night—slowly learning through broken builds, trial and error, and patient reading.',
    },
    {
      index: '練',
      period: '2022 — 2024',
      kind: 'Education',
      title: 'Tempering the Craft',
      place: 'FPT Polytechnic College',
      description:
        'Stepped onto a steadier path with Java, Spring Boot, and C++—learning to turn scattered experiments into cleaner, workable software.',
    },
    {
      index: '行',
      period: '2024 — Now',
      kind: 'Work',
      title: 'Walking the Road',
      place: 'IT · Pu Studio',
      description:
        'By day: tending web ERP systems and Python tools. By night: tinkering with legacy Java game servers (NSO, NRO…), H5 stacks, and Linux VPS. Still an apprentice on the road.',
    },
  ],
  skills: [
    { category: 'Languages', index: '壹', description: 'Simple ink strokes shaped into working code.', items: ['C++', 'Java', 'Python', 'JavaScript', 'C#'] },
    { category: 'Web & ERP', index: '貳', description: 'Everyday business flows made steady and clear.', items: ['Spring Boot', 'Node.js', 'React', 'Next.js', 'REST APIs'] },
    { category: 'Game & Reversing', index: '參', description: 'Quiet midnight studies in old game worlds and mods.', items: ['Java servers', 'H5 servers', 'Memory hacks', 'Reversing', 'Game mods'] },
    { category: 'Systems & Infra', index: '肆', description: 'Keeping Linux servers and mist-bound stacks steady.', items: ['Linux', 'VPS setup', 'Nginx', 'Networking', 'Deployment'] },
    { category: 'Data', index: '伍', description: 'Orderly shelves for tables, records, and memory.', items: ['MySQL', 'PostgreSQL', 'SQLite', 'MongoDB', 'Redis'] },
    { category: 'Tools', index: '陸', description: 'Humble daily implements around the desk.', items: ['Git', 'Docker', 'VS Code', 'Figma', 'CI/CD'] },
  ],
  // Work projects stay sealed under NDA—kept brief as modest scroll summaries.
  projects: [
    {
      id: 'erp-suite',
      name: 'ERP Suite',
      type: 'Web platform · Private',
      description: 'A decoupled React SPA & Express API over PostgreSQL—tending orders, ledgers, and 84 admin views on one calm desk.',
      longDescription: 'A full-stack internal ERP & storefront built with the team (~118k LOC): React 18 + Vite PWA, Tailwind, Radix UI, and TanStack Query on Cloudflare Pages paired with a Node 20 / Express API (PM2 cluster, 61 routes), raw PostgreSQL (228 tables via pg), Sharp WebP pipelines, and VNPay checkout. Specifics stay sealed under NDA.',
      stack: ['React 18', 'Express', 'PostgreSQL', 'Vite PWA', 'Tailwind'],
      role: 'Full-stack developer',
      result: '~118k LOC · 228 tables · 84 admin & 38 public views in daily use.',
      thumbnail: '/assets/project-erp.webp',
      github: null as string | null,
      demo: null as string | null,
    },
    { id: 'python-automation', name: 'Automation App', type: 'Python tooling · Private', description: 'A small Python helper turning repetitive office routines into a single quiet run.', longDescription: 'An internal Python tool connected to the shared PostgreSQL database, turning manual office routines into simple repeatable runs. Built at work; details remain sealed under NDA.', stack: ['Python', 'FastAPI', 'PostgreSQL'], role: 'Developer', result: 'Eased routine manual work step by step.', thumbnail: '/assets/project-automation.webp', github: null as string | null, demo: null as string | null },
    { id: 'game-server-revival', name: 'Server Revival', type: 'Game backend · Personal', description: 'Tending to old Java game servers after hours—patching relics so familiar worlds stay lit.', longDescription: 'A free-time study working with legacy Java game servers (NSO/NRO): tracing older source code, mending bugs, and adding small tweaks. Kept private.', stack: ['Java', 'Netty', 'MySQL'], role: 'Hobby maintainer', result: 'Kept an old realm running calmly again.', thumbnail: '/assets/project-revival.webp', github: null as string | null, demo: null as string | null },
    {
      id: 'idesk-remote',
      name: 'iDeskRemote',
      type: 'Desktop · Open source',
      description: 'A lean Win32 C++ tool mirroring iPhone screen & sound over USB with low-latency game key mapping.',
      longDescription: 'An open-source native Windows app (< 1 MB) written in plain Win32 C++20 around a low-latency GPU H.264 stream and Python HID bridge—bringing iPhone video and audio over USB at 60 fps with mouse, keyboard, XInput gamepad support, and a visual 13-control key-map editor for mobile games.',
      stack: ['C++20', 'Win32', 'H.264', 'Python', 'XInput'],
      role: 'Author & maintainer',
      result: 'Open-source Windows client (< 1 MB) at 60 fps over USB.',
      thumbnail: '/assets/project-h5.webp',
      github: 'https://github.com/xdre4m524/iDeskRemote' as string | null,
      demo: null as string | null,
    },
  ],
} as const;

export type SocialType =
  | 'facebook'
  | 'tiktok'
  | 'discord'
  | 'onlyfans'
  | 'github'
  | 'youtube'
  | 'instagram'
  | 'twitter'
  | 'telegram'
  | 'zalo'
  | 'email'
  | 'website'
  | 'custom';

export type SocialLink = {
  type: SocialType;
  url: string;
  label?: string;
};

export type SiteConfig = typeof siteConfig;
