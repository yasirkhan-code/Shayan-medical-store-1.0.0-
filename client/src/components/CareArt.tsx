import { useId } from 'react';

export type CareKind = 'first-aid' | 'personal' | 'wellness' | 'home' | 'all';

export function careKind(value: string | null | undefined): CareKind {
  const text = (value ?? '').toLowerCase();
  if (/first.?aid|bandage|wound|dressing/.test(text)) return 'first-aid';
  if (/home|device|monitor|thermometer|equipment/.test(text)) return 'home';
  if (/wellness|fitness|nutrition|supplement|support|mobility/.test(text)) return 'wellness';
  if (/personal|skin|hygiene|beauty|care|baby/.test(text)) return 'personal';
  return 'all';
}

/** Original, decorative illustrations for collections and listings without a photo. */
export function CareArt({ kind = 'all', className = '' }: { kind?: CareKind; className?: string }) {
  const id = useId().replace(/:/g, '');
  const fill = (name: string) => `url(#${id}-${name})`;
  return <svg className={className} viewBox="0 0 160 112" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-mint`} x1="0" x2="1" y1="0" y2=".2"><stop stopColor="#56aa96"/><stop offset=".22" stopColor="#b9ebce"/><stop offset=".65" stopColor="#88d0af"/><stop offset="1" stopColor="#4a9f88"/></linearGradient>
      <linearGradient id={`${id}-coral`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ffc09d"/><stop offset=".5" stopColor="#f48a70"/><stop offset="1" stopColor="#d76150"/></linearGradient>
      <linearGradient id={`${id}-lilac`} x1="0" x2="1" y1="0" y2=".15"><stop stopColor="#9188cc"/><stop offset=".25" stopColor="#d9d4ff"/><stop offset=".7" stopColor="#b6ade9"/><stop offset="1" stopColor="#8d80c2"/></linearGradient>
      <linearGradient id={`${id}-cream`} x1="0" x2="1" y1="0" y2=".15"><stop stopColor="#d2dfd4"/><stop offset=".25" stopColor="#fffdf0"/><stop offset=".7" stopColor="#f2f7e7"/><stop offset="1" stopColor="#b6cebc"/></linearGradient>
      <linearGradient id={`${id}-gold`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ffe5a9"/><stop offset=".55" stopColor="#f4c46f"/><stop offset="1" stopColor="#d69a4f"/></linearGradient>
      <filter id={`${id}-shadow`} x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <ellipse cx="81" cy="99" rx="49" ry="6" fill="#224f48" opacity=".17" filter={fill('shadow')}/>
    {kind === 'first-aid' && <g transform="rotate(-9 79 59)">
      <path d="M29 40 42 30h75l-13 10Z" fill="#ffc4a5"/><path d="m104 40 13-10v51l-13 12Z" fill="#c86151"/>
      <rect x="29" y="40" width="75" height="53" rx="8" fill={fill('coral')}/><path d="M34 44h64" stroke="#ffd6b9" strokeWidth="2"/>
      <rect x="49" y="49" width="32" height="32" rx="9" fill="#ffe7d2"/><path d="M61 54h8v8h8v7h-8v8h-8v-8h-8v-7h8Z" fill="#e77760"/>
    </g>}
    {kind === 'personal' && <g transform="rotate(10 81 56)">
      <path d="M66 34c0 7-12 10-12 21v32c0 8 5 12 13 12h23c8 0 13-4 13-12V55c0-10-10-14-11-21Z" fill={fill('mint')}/>
      <rect x="65" y="27" width="28" height="10" rx="3" fill={fill('cream')}/><path d="M72 27V16h14v11" fill={fill('cream')}/><path d="M71 15c0-4 3-6 7-6h21l6 6-5 3-6-4H71Z" fill={fill('cream')}/>
      <path d="M55 57c14 3 33 3 47 0v23c-14 3-32 3-47 0Z" fill="#ecf8e9"/><path d="M76 61h5v5h5v5h-5v5h-5v-5h-5v-5h5Z" fill="#62a68b"/>
    </g>}
    {kind === 'wellness' && <g transform="rotate(-14 82 58)">
      <path d="M52 31h51v10l-5 41c-1 9-6 14-14 14H70c-8 0-13-6-14-14l-4-41Z" fill={fill('lilac')}/>
      <path d="M54 32h47v7H54Z" fill="#a19ad4"/><rect x="62" y="90" width="29" height="10" rx="3" fill="#8b82be"/>
      <path d="M55 53c15 3 30 3 46 0l-3 22c-14 3-28 3-42 0Z" fill="#efeaff"/>
      <path d="M78 55c-7 8-10 12-10 16a10 10 0 0 0 20 0c0-4-3-8-10-16Z" fill="#9b8ed0"/>
    </g>}
    {kind === 'home' && <g transform="rotate(-8 80 60)">
      <path d="M30 43 42 31h70l13 12-10 42-11 9H39Z" fill="#91bbae"/>
      <rect x="30" y="42" width="85" height="47" rx="13" fill={fill('cream')} stroke="#bad0bc"/>
      <rect x="40" y="50" width="42" height="26" rx="5" fill="#adcdbb"/><path d="M48 69h7m4-12h12m-12 6h12m-12 6h12" stroke="#527c6c" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="97" cy="64" r="7" fill={fill('mint')}/><path d="M42 43h59" stroke="#fff" strokeWidth="2" opacity=".7"/>
    </g>}
    {kind === 'all' && <>
      <g transform="rotate(-12 58 59)"><path d="m29 38 10-9h49l-10 9Z" fill="#ffd5a1"/><path d="m78 38 10-9v46L78 85Z" fill="#c48b4c"/><rect x="29" y="38" width="49" height="47" rx="4" fill={fill('gold')}/><path d="M37 51h31m-31 6h23" stroke="#fff0c7" strokeWidth="3" strokeLinecap="round"/></g>
      <g transform="rotate(13 99 65)"><path d="M83 45c0 6-6 9-6 16v23c0 7 4 11 11 11h20c7 0 11-4 11-11V61c0-7-6-11-7-16Z" fill={fill('mint')}/><rect x="83" y="36" width="30" height="11" rx="3" fill={fill('cream')}/><path d="M78 64c13 3 27 3 40 0v16c-14 3-27 3-40 0Z" fill="#f1f9e9"/><path d="M95 65h5v5h5v5h-5v5h-5v-5h-5v-5h5Z" fill="#63a78b"/></g>
    </>}
  </svg>;
}
