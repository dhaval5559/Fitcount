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
    // ---- New Spartan / Warrior / Legendary symbols (additive) ----
    case 'spartanHelmet':
      return (
        <g>
          <path d="M5 9.8c1-4 3.4-6.3 7-6.3s6 2.3 7 6.3Z" {...fill} />
          <path d="M6 10a6 6 0 0 1 12 0v5.4c0 2.3-2.4 3.6-6 3.6s-6-1.3-6-3.6Z" {...stroke} strokeWidth="2" />
          <path d="M7.6 12.6h2.8M13.6 12.6h2.8M12 11.6v6.6" {...stroke} strokeWidth="1.8" />
          <path d="M9.5 4.2 12 2l2.5 2.2" {...stroke} strokeWidth="1.5" />
        </g>
      );
    case 'spartanCrest':
      return (
        <g>
          <path d="M3.5 7.2C5.5 3.6 8.8 2 12 2s6.5 1.6 8.5 5.2c-2.6-1.2-5.3-1.7-8.5-1.7s-5.9.5-8.5 1.7Z" {...fill} />
          <path d="M6.2 10a5.8 5.8 0 0 1 11.6 0v5.2c0 2.3-2.3 3.6-5.8 3.6s-5.8-1.3-5.8-3.6Z" {...stroke} strokeWidth="2" />
          <path d="M8 12.6h2.5M13.5 12.6H16M12 11.6v6.4" {...stroke} strokeWidth="1.8" />
        </g>
      );
    case 'leonidasHelmet':
      return (
        <g>
          <path d="m12 1.6 1.5 3 3.2-1-1 3.3 3.2 1.2" {...stroke} strokeWidth="1.6" />
          <path d="M4.5 8.8C6 4.8 8.8 3.2 12 3.2s6 1.6 7.5 5.6Z" {...fill} />
          <path d="M6 10.2a6 6 0 0 1 12 0v5.6c0 2.3-2.4 3.7-6 3.7s-6-1.4-6-3.7Z" {...stroke} strokeWidth="2" />
          <path d="M7.6 13h2.7M13.7 13h2.7M12 12v6.5" {...stroke} strokeWidth="1.9" />
          <path d="m11 16.4 1-2.3 1 2.3M10.6 15.5h2.8" {...stroke} strokeWidth="1.2" stroke={tier.light} />
        </g>
      );
    case 'greekShield':
      return (
        <g>
          <circle cx="12" cy="12" r="9.2" {...stroke} strokeWidth="2" />
          <circle cx="12" cy="12" r="6.8" {...stroke} strokeWidth="1.2" strokeDasharray="2.4 2" />
          <path d="M8.6 17 12 6.8 15.4 17M10 14h4" {...stroke} strokeWidth="2" />
          <circle cx="12" cy="12" r="1.1" {...fill} />
        </g>
      );
    case 'titanShield':
      return (
        <g>
          <path d="M12 2.5 20.5 6v6.2c0 5-3.5 8.4-8.5 9.5-5-1.1-8.5-4.5-8.5-9.5V6Z" {...stroke} strokeWidth="2" />
          <path d="M12 5.5v13M6.8 11.4h10.4" {...stroke} strokeWidth="1.9" />
          <circle cx="8.5" cy="8" r="1" {...fill} /><circle cx="15.5" cy="8" r="1" {...fill} />
          <circle cx="12" cy="11.4" r="1.8" {...fill} />
        </g>
      );
    case 'crossedSwords':
      return (
        <g>
          <path d="M3.5 3.5 17 17M20.5 3.5 7 17" {...stroke} strokeWidth="2.3" />
          <path d="m13.4 16.6 4.2-4.2M10.6 16.6l-4.2-4.2" {...stroke} strokeWidth="2" />
          <path d="m17 17 3.2 3.2M7 17l-3.2 3.2" {...stroke} strokeWidth="2.2" />
          <circle cx="3.5" cy="3.5" r="1.3" {...fill} /><circle cx="20.5" cy="3.5" r="1.3" {...fill} />
        </g>
      );
    case 'laurelWreath':
      return (
        <g>
          <path d="M12 20.4C7.1 20.4 3.5 16.7 3.5 12S7.1 3.6 12 3.6s8.5 3.7 8.5 8.4-3.6 8.4-8.5 8.4Z" {...stroke} strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M5.4 9.2 3 8.5M4.6 13.4H2.2M6.2 17.1l-2.3 1.1M18.6 9.2l2.4-.7M19.4 13.4h2.4M17.8 17.1l2.3 1.1" {...stroke} strokeWidth="1.4" />
          <path d="m12 8.2 1.3 2.8 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4Z" {...fill} />
          <path d="m9.7 20.4 2.3 2.3 2.3-2.3" {...stroke} strokeWidth="1.6" />
        </g>
      );
    case 'laurelCrown':
      return (
        <g>
          <path d="M3.2 16.8 4.8 7.6l4.1 4.2L12 5.2l3.1 6.6 4.1-4.2 1.6 9.2Z" {...stroke} strokeWidth="2" />
          <path d="M4.2 20h15.6" {...stroke} strokeWidth="2" />
          <path d="M6.2 13.8C4.8 11.8 4.5 9.8 5.4 8M17.8 13.8c1.4-2 1.7-4 .8-5.8" {...stroke} strokeWidth="1.4" />
          <circle cx="12" cy="14.8" r="1.6" {...fill} />
        </g>
      );
    case 'spartanEagle':
    case 'eagle':
      return (
        <g>
          <path d="M12 8.4 8.4 5 3.2 6.2l3.1 4.1-2.6 1.5 4.3 1.6L12 11.8l4 1.6 4.3-1.6-2.6-1.5 3.1-4.1L15.6 5Z" {...fill} />
          <circle cx="12" cy="6" r="1.8" {...fill} />
          <path d="m12 12-1.6 6.3L12 21l1.6-2.7Z" {...fill} />
          <path d="M9.2 15.4 12 14l2.8 1.4" {...stroke} strokeWidth="1.4" stroke={tier.light} />
        </g>
      );
    case 'wingedFoot':
      return (
        <g>
          <path d="M4 7.5c3-3.2 6.5-3.8 10-2.2l-1.5 3.2 4.5-1-2.3 3.6 4.3 1.4-4.8 1.8c-1.2 2.6-3.4 4.2-6.2 4.2-2.4 0-4-1.2-4-3.2 0-1.7 1-2.8 2.4-3.2-1.2-.8-1.8-2-1.4-3.4Z" {...fill} />
          <path d="M7 13.5c2-.8 4-.5 5.5.8" {...stroke} strokeWidth="1.4" stroke={tier.light} />
        </g>
      );
    case 'lightningBolt':
      return (
        <g>
          <path d="M14.2 1.8 5 13h5.4l-1 9.2L19 10.4h-5.4Z" {...fill} />
          <path d="M2.8 4.2 5 5.2M21.2 4.2 19 5.2M2.5 18.2l2.2-1M21.5 18.2l-2.2-1" {...stroke} strokeWidth="1.5" />
        </g>
      );
    case 'phoenixWings':
      return (
        <g>
          <path d="M12 2.5c1.7 2.5 2.2 4.7 1.4 7 2.5-2.6 5.2-3.4 8-2.8-1.8 2.4-3 4.5-3.4 6.6 1.8-.4 3.4 0 4.8 1.2-3 1.8-5.6 2.5-8 2.1-.6 2.2-1.8 3.9-2.8 4.9-1-1-2.2-2.7-2.8-4.9-2.4.4-5-.3-8-2.1 1.4-1.2 3-1.6 4.8-1.2-.4-2.1-1.6-4.2-3.4-6.6 2.8-.6 5.5.2 8 2.8-.8-2.3-.3-4.5 1.4-7Z" {...fill} />
          <path d="M12 21c-1.6 0-2.6-1-2.6-2.3 0-1.3 1.1-2.2 2.6-3.8 1.5 1.6 2.6 2.5 2.6 3.8 0 1.3-1 2.3-2.6 2.3Z" fill={tier.light} />
        </g>
      );
    case 'phoenixFlame':
      return (
        <g>
          <path d="M12 2.2c1.8 2.6 2.4 4.4 2 6.3 1.6-1.4 3.4-1.8 5.2-1.2-1.4 2.1-2.2 4.2-2.2 6.2 1.5-.2 2.8.3 3.8 1.4-2.7 1.7-5.2 2.4-7.6 2.1-1.1-.2-1.7-.7-1.2-1.4 1.4-2 .9-4.4-.8-6.4.3 2-.3 3.4-1.6 4.4-.7-2.2-.6-4.3.4-6.3.3-.6.6-1.1 1-1.7Z" {...fill} />
          <path d="M4.5 20.5c2.3-2 4.7-2 7.5 0 2.8 2 5.2 2 7.5 0" {...stroke} strokeWidth="2" />
          <circle cx="12" cy="16.5" r="1.4" fill={tier.light} />
        </g>
      );
    case 'eternalFlame':
      return (
        <g>
          <path d="M12 2.4c3.2 3.6 5.2 6.2 5.2 9.2a5.2 5.2 0 0 1-10.4 0c0-2 1-3.6 2.2-5 .1 1.8.8 2.6 1.6 3.1-.8-2.7-.3-5 1.4-7.3Z" {...fill} />
          <path d="M6.5 20.8c1.9-1.9 3.6-1.9 5.5 0 1.9 1.9 3.6 1.9 5.5 0" {...stroke} strokeWidth="2" />
          <circle cx="12" cy="13.4" r="1.6" fill={tier.light} />
        </g>
      );
    case 'ironGreaves':
      return (
        <g>
          <path d="M6.5 3h4.2l-.8 7.8 1.6 3-1 7.2H7l-1-7.2 1.6-3Z" {...stroke} strokeWidth="1.8" />
          <path d="M13.3 3h4.2l1.6 7.8-1.6 3-1 7.2h-3.5l-1-7.2 1.6-3Z" {...stroke} strokeWidth="1.8" />
          <path d="M6.5 8.5h4M13.5 8.5h4M6.8 14h3.6M13.6 14h3.6" {...stroke} strokeWidth="1.4" />
        </g>
      );
    case 'ironGrip':
    case 'titanGrip':
      return (
        <g>
          <path d="M2 8.2h20" {...stroke} strokeWidth="2.2" />
          <path d="M7 8.2v3.2a5 5 0 0 0 10 0V8.2" {...stroke} strokeWidth="2" />
          <path d="M9.5 11v4.2M12 11v5M14.5 11v4.2" {...stroke} strokeWidth="1.5" />
          <circle cx="3" cy="8.2" r="1.5" {...fill} /><circle cx="21" cy="8.2" r="1.5" {...fill} />
        </g>
      );
    case 'shieldFlame':
      return (
        <g>
          <path d="M12 2.5 20 5.5v6.2c0 5.1-3.4 8.6-8 10-4.6-1.4-8-4.9-8-10V5.5Z" {...stroke} strokeWidth="2" />
          <path d="M12 6.8c2 2.6 3.2 4.2 3.2 6.2a3.2 3.2 0 0 1-6.4 0c0-1.5.8-2.6 1.6-3.6.1 1.5.6 2.1 1.1 2.5-.5-2-.2-3.6.5-5.1Z" {...fill} />
        </g>
      );
    case 'risingStar':
      return (
        <g>
          <path d="m12 2.8 1.6 4.9 5.1 1.6-5.1 1.6L12 15.8l-1.6-4.9-5.1-1.6 5.1-1.6Z" {...fill} />
          <path d="M3 19.8h18M5.5 17.2h13" {...stroke} strokeWidth="1.8" />
          <path d="M12 17.5v2.3" {...stroke} strokeWidth="1.4" />
        </g>
      );
    case 'starMedal':
      return (
        <g>
          <path d="m8.5 2 2 5M15.5 2l-2 5" {...stroke} strokeWidth="1.8" />
          <circle cx="12" cy="13.8" r="7.4" {...stroke} strokeWidth="2" />
          <path d="m12 8.8 1.3 2.8 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4Z" {...fill} />
        </g>
      );
    case 'titanCrown':
      return (
        <g>
          <path d="M2.8 17.5 4.5 6l3.9 5L12 4.5 15.6 11l3.9-5 1.7 11.5Z" {...stroke} strokeWidth="2" />
          <path d="M4 20.2h16" {...stroke} strokeWidth="2" />
          <path d="m12 12 1.4 2.8 3 .4-2.2 2.1.6 3-2.8-1.5-2.8 1.5.6-3-2.2-2.1 3-.4Z" {...fill} />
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
