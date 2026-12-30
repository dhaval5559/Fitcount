import React, { useId } from 'react';
import { MEDAL_TIERS } from '../data/medals.js';

// Original, hand-authored SVG medal iconography (24×24 local coordinates).
// No external or copyrighted assets are used.
function MedalSymbol({ icon, tier }) {
  const stroke = { stroke: tier.dark, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  const fill = { fill: tier.dark };
  switch (icon) {
    case 'footsteps':
      return (
        <g>
          <ellipse cx="8" cy="9" rx="3" ry="5" transform="rotate(-18 8 9)" {...fill} />
          <circle cx="5" cy="2.8" r="1" {...fill} /><circle cx="8" cy="2" r="1.1" {...fill} /><circle cx="11" cy="2.6" r="0.9" {...fill} />
          <ellipse cx="16.5" cy="15" rx="3" ry="5" transform="rotate(18 16.5 15)" {...fill} />
          <circle cx="14" cy="21.2" r="1" {...fill} /><circle cx="17" cy="21.8" r="1.1" {...fill} /><circle cx="20" cy="21" r="0.9" {...fill} />
        </g>
      );
    case 'spark':
      return (
        <g>
          <path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8Z" fill={tier.dark} />
          <path d="M18.5 4.5v3M17 6h3M5 17v2.5M3.8 18.2h2.4" {...stroke} strokeWidth="1.2" />
        </g>
      );
    case 'shield':
      return (
        <g>
          <path d="M12 2.5 20 5.5v6.2c0 5.1-3.4 8.6-8 10-4.6-1.4-8-4.9-8-10V5.5Z" {...stroke} strokeWidth="2" />
          <path d="m8.2 12.1 2.6 2.7 5-5.4" {...stroke} strokeWidth="2.2" />
        </g>
      );
    case 'laurel':
      return (
        <g>
          <path d="M8.5 20C4.5 17.2 3.5 11.6 6.8 6.5M15.5 20c4-2.8 5-8.4 1.7-13.5" {...stroke} />
          <path d="M6 9.5 3.5 8.7M5.6 13.6 3 13.6M7.2 17.2 4.8 18.2M18 9.5l2.5-.8M18.4 13.6H21M16.8 17.2l2.4 1" {...stroke} strokeWidth="1.3" />
          <path d="m12 6.8 1.3 2.8 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4Z" {...fill} />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M3 17.5 4.7 7l4.3 4 3-6 3 6 4.3-4 1.7 10.5Z" {...stroke} strokeWidth="1.9" />
          <path d="M4.5 20h15" {...stroke} strokeWidth="2" />
          <circle cx="12" cy="14.7" r="1.4" {...fill} /><circle cx="7.2" cy="14.5" r="0.9" {...fill} /><circle cx="16.8" cy="14.5" r="0.9" {...fill} />
        </g>
      );
    case 'hundred':
      return (
        <g>
          <text x="12" y="15.3" textAnchor="middle" fontSize="9" fontWeight="800" fontFamily="inherit" fill={tier.dark}>100</text>
          <path d="M4.5 19.5c4.6 2.2 10.4 2.2 15 0" {...stroke} strokeWidth="1.4" />
          <path d="M6.5 5.5c2-1.4 4-1.8 5.5-1.8s3.5.4 5.5 1.8" {...stroke} strokeWidth="1.4" />
        </g>
      );
    case 'pushup':
      return (
        <g>
          <circle cx="18.6" cy="7.5" r="2.3" {...fill} />
          <path d="M16.4 9.2 8 14.5M8 14.5 4.2 18.8M14.2 11.2l-1.8 5.8 1 5M9.5 13.4l-.6 6.6" {...stroke} strokeWidth="2" />
          <path d="M3 20h18" {...stroke} strokeWidth="1.3" />
        </g>
      );
    case 'dumbbell':
      return (
        <g>
          <path d="M6.5 12h11" {...stroke} strokeWidth="2.2" />
          <rect x="2.5" y="8" width="3" height="8" rx="1" {...fill} />
          <rect x="5.5" y="9.5" width="2" height="5" rx="0.7" {...fill} />
          <rect x="18.5" y="8" width="3" height="8" rx="1" {...fill} />
          <rect x="16.5" y="9.5" width="2" height="5" rx="0.7" {...fill} />
        </g>
      );
    case 'bolt':
      return (
        <g>
          <path d="M13.5 2.3 5.5 13h5.2l-.7 8.7L18.5 11h-5.2Z" {...fill} />
          <path d="M13.5 2.3 5.5 13h5.2l-.7 8.7L18.5 11h-5.2Z" {...stroke} strokeWidth="1" />
        </g>
      );
    case 'squat':
      return (
        <g>
          <circle cx="12" cy="4.6" r="2.2" {...fill} />
          <path d="M12 7v6.5l-4.5 2.5-1.5 6M12 13.5l4.5 2.5 1.5 6M10 9.5 6.5 12M14 9.5l3.5 2.5" {...stroke} strokeWidth="2" />
        </g>
      );
    case 'pullup':
      return (
        <g>
          <path d="M3 4.5h18" {...stroke} strokeWidth="2.2" />
          <path d="M8 4.5v3M16 4.5v3M8 7.5c2.4 1.2 5.6 1.2 8 0" {...stroke} />
          <circle cx="12" cy="10" r="2" {...fill} />
          <path d="M12 12v6.5M12 18.5 8.5 22M12 18.5 15.5 22M12 13.5 8 11M12 13.5l4-2.5" {...stroke} strokeWidth="1.8" />
        </g>
      );
    case 'compass':
      return (
        <g>
          <circle cx="12" cy="12" r="9" {...stroke} strokeWidth="1.8" />
          <path d="m15.5 8.5-2 5-5 2 2-5Z" {...fill} />
          <circle cx="12" cy="12" r="1" fill={tier.light} />
          <path d="M12 1.8v2M12 20.2v2M1.8 12h2M20.2 12h2" {...stroke} strokeWidth="1.3" />
        </g>
      );
    case 'compassStar':
      return (
        <g>
          <path d="m12 2 2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1Z" {...stroke} strokeWidth="1.8" />
          <path d="m12 6.8 1.3 3.9 3.9 1.3-3.9 1.3-1.3 3.9-1.3-3.9-3.9-1.3 3.9-1.3Z" {...fill} />
        </g>
      );
    case 'orbit':
      return (
        <g>
          <circle cx="12" cy="12" r="4" {...fill} />
          <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-28 12 12)" {...stroke} />
          <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(32 12 12)" {...stroke} strokeWidth="1.3" />
          <circle cx="20.3" cy="7.4" r="1.5" {...fill} />
        </g>
      );
    case 'target':
      return (
        <g>
          <circle cx="12" cy="12" r="8.5" {...stroke} strokeWidth="1.8" />
          <circle cx="12" cy="12" r="5" {...stroke} strokeWidth="1.6" />
          <circle cx="12" cy="12" r="1.8" {...fill} />
          <path d="m12 12 8-8M17 4h3v3" {...stroke} strokeWidth="1.7" />
        </g>
      );
    case 'flag':
      return (
        <g>
          <path d="M5 21V3" {...stroke} strokeWidth="2" />
          <path d="M5 4c4-2 6 2 10 0 1.8-.8 3.2-.6 4 0v9c-3.5-1.8-5.5-.5-8 .5-2.8 1.1-4.5-.8-6 0Z" {...fill} />
          <path d="M5 4c4-2 6 2 10 0 1.8-.8 3.2-.6 4 0" {...stroke} strokeWidth="1" />
        </g>
      );
    case 'trophy':
      return (
        <g>
          <path d="M7 4h10v6a5 5 0 0 1-10 0Z" {...stroke} strokeWidth="1.9" />
          <path d="M7 6H4v2.5c0 2 1.3 3.3 3 3.5M17 6h3v2.5c0 2-1.3 3.3-3 3.5" {...stroke} strokeWidth="1.6" />
          <path d="M12 15v4M8.5 20h7" {...stroke} strokeWidth="2" />
          <path d="m12 7 1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 9.3l2-.3Z" {...fill} />
        </g>
      );
    case 'phoenix':
    default:
      return (
        <g>
          <path d="M12 21c-4.6 0-7.5-3-7.5-6.9 0-3 1.8-5 3-7.1.5 2 1.6 2.8 2.5 3.2C9.5 7.7 10.8 4.5 12 2.5c1.2 2 2.5 5.2 2 7.7.9-.4 2-1.2 2.5-3.2 1.2 2.1 3 4.1 3 7.1C19.5 18 16.6 21 12 21Z" {...fill} />
          <path d="M12 21c-2 0-3.2-1.2-3.2-2.8 0-1.6 1.4-2.7 3.2-4.7 1.8 2 3.2 3.1 3.2 4.7 0 1.6-1.2 2.8-3.2 2.8Z" fill={tier.light} />
        </g>
      );
  }
}

const BEAD_ANGLES = Array.from({ length: 36 }, (_, index) => (index * 10 * Math.PI) / 180);

export default function MedalArt({ medal, size = 108, locked = false, className = '' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tier = MEDAL_TIERS[medal.tier] || MEDAL_TIERS.bronze;
  const isDiamond = medal.tier === 'diamond' || medal.tier === 'platinum';
  const id = (name) => `${name}-${uid}`;

  return (
    <div
      className={`medal-art ${locked ? 'medal-art--locked' : 'medal-art--unlocked'} ${className}`}
      style={{ width: size, '--medal-glow': tier.glow }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 142" width={size} height={Math.round((size * 142) / 120)} role="presentation">
        <defs>
          <linearGradient id={id('ribbon')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={tier.ribbonA} />
            <stop offset="52%" stopColor={tier.ribbonB} />
            <stop offset="100%" stopColor={tier.ribbonA} />
          </linearGradient>
          <linearGradient id={id('ribbonFold')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tier.ribbonA} />
            <stop offset="100%" stopColor={tier.ribbonB} />
          </linearGradient>
          <linearGradient id={id('bevel')} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={tier.light} />
            <stop offset="22%" stopColor={tier.rim} />
            <stop offset="48%" stopColor={tier.dark} />
            <stop offset="72%" stopColor={tier.mid} />
            <stop offset="100%" stopColor={tier.dark} />
          </linearGradient>
          <radialGradient id={id('body')} cx="34%" cy="26%" r="76%">
            <stop offset="0%" stopColor={tier.light} />
            <stop offset="38%" stopColor={tier.mid} />
            <stop offset="78%" stopColor={tier.dark} />
            <stop offset="100%" stopColor={tier.rim} />
          </radialGradient>
          <linearGradient id={id('icon')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={tier.dark} />
            <stop offset="100%" stopColor={tier.dark} stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id={id('specular')} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <filter id={id('shadow')} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#000000" floodOpacity="0.36" />
          </filter>
          <filter id={id('emboss')} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="0.5" floodColor="#FFFFFF" floodOpacity="0.6" />
          </filter>
        </defs>

        {/* Woven ribbon tails */}
        <g filter={`url(#${id('shadow')})`}>
          <path d="M36 4h18l8 52-17-9-17 9Z" fill={`url(#${id('ribbon')})`} stroke={tier.ribbonB} strokeWidth="1" />
          <path d="M66 4h18l-9 52-17-9Z" fill={`url(#${id('ribbon')})`} stroke={tier.ribbonB} strokeWidth="1" />
          <path d="M36 4h48v14H36Z" fill={`url(#${id('ribbonFold')})`} opacity="0.95" />
          <path d="M39 7h42" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="2 2" />
        </g>

        {/* Medallion body */}
        <g filter={`url(#${id('shadow')})`}>
          <circle cx="60" cy="85" r="43" fill={`url(#${id('bevel')})`} stroke={tier.dark} strokeWidth="1.4" />
          <circle cx="60" cy="85" r="38.5" fill="none" stroke={tier.light} strokeOpacity="0.55" strokeWidth="1.2" />
          {BEAD_ANGLES.map((angle, index) => (
            <circle
              key={index}
              cx={60 + Math.cos(angle) * 40.8}
              cy={85 + Math.sin(angle) * 40.8}
              r={index % 3 === 0 ? 1.1 : 0.75}
              fill={index % 2 === 0 ? tier.light : tier.dark}
              opacity={index % 2 === 0 ? 0.9 : 0.55}
            />
          ))}
          <circle cx="60" cy="85" r="33.5" fill={`url(#${id('body')})`} stroke={tier.dark} strokeWidth="1.6" />
          <circle cx="60" cy="85" r="28.5" fill="none" stroke={tier.light} strokeOpacity="0.42" strokeWidth="0.9" strokeDasharray="1.4 2" />
          {isDiamond && (
            <g opacity="0.5">
              <path d="M60 48 73 61 60 74 47 61ZM60 96l13 13-13 13-13-13Z" fill="#FFFFFF" fillOpacity="0.2" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="0.7" />
            </g>
          )}
          {/* Curved specular highlight and lower bounce light */}
          <path d="M32 72a29 29 0 0 1 38-22" fill="none" stroke={`url(#${id('specular')})`} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
          <path d="M44 112a29 29 0 0 0 31-4" fill="none" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Unique embossed center symbol */}
        <g transform="translate(45 70) scale(1.25)" filter={`url(#${id('emboss')})`}>
          <MedalSymbol icon={medal.icon} tier={{ ...tier, dark: 'url(#' + id('icon') + ')' }} />
        </g>

        {/* Locked padlock badge */}
        {locked && (
          <g transform="translate(85 105)">
            <circle cx="10" cy="10" r="11" fill="#1C222C" stroke="#64748B" strokeWidth="1.5" />
            <path d="M6.5 9V7a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="5" y="9" width="10" height="7.5" rx="1.6" fill="#CBD5E1" />
            <circle cx="10" cy="12.5" r="1" fill="#334155" />
          </g>
        )}
      </svg>
    </div>
  );
}
