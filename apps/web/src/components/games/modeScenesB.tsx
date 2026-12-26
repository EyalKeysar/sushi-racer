import type { CSSProperties } from 'react';
import { MiniSushi, Sparkle, type ModeScene } from './modeScenesA';

export const SCENES_B: Record<string, ModeScene> = {
  defense: {
    bg: 'from-[#DDF5EE] via-[#EEFBF7] to-[#C4EDE0] dark:from-[#162E29] dark:via-[#162623] dark:to-[#1B3831]',
    art: (
      <>
        <rect x={0} y={62} width={220} height={20} fill="#3C4448" opacity={0.85} />
        <g transform="translate(26 22)">
          <rect x={4} y={24} width={28} height={22} rx={5} fill="#B07A47" />
          <path d="M6 26 Q18 2 30 26 Z" fill="#7FB539" />
          <circle cx={18} cy={18} r={3} fill="#D9F5C4" />
        </g>
        <circle cx={62} cy={40} r={5} fill="#7FB539" className="menu-orb" />
        <circle
          cx={62}
          cy={40}
          r={4}
          fill="#9BD45A"
          className="menu-orb"
          style={{ '--float-delay': '0.75s' } as CSSProperties}
        />
        <g transform="translate(154 54)">
          <g className="customer-waddle">
            <path d="M-15 -5 L-13 -19 L-4 -11 Z M15 -5 L13 -19 L4 -11 Z" fill="#E07A2F" />
            <ellipse cx={0} cy={0} rx={16} ry={14} fill="#F4A259" />
            <g className="sushi-eyes">
              <circle cx={-5} cy={-2} r={2} fill="#1F2A24" />
              <circle cx={5} cy={-2} r={2} fill="#1F2A24" />
            </g>
            <path d="M-4 4 q4 4 8 0" stroke="#1F2A24" strokeWidth={1.6} fill="none" />
          </g>
        </g>
      </>
    ),
  },

  run: {
    bg: 'from-[#F6E4C8] via-[#FBF2E1] to-[#EDD0A6] dark:from-[#332719] dark:via-[#282017] dark:to-[#3D2E1D]',
    art: (
      <>
        <path
          d="M28 70 Q68 30 108 54 T186 34"
          stroke="#B07A47"
          strokeWidth={3}
          strokeDasharray="6 6"
          fill="none"
        />
        <circle cx={28} cy={70} r={7} fill="#7FB539" stroke="#FFFDF7" strokeWidth={2} />
        <circle cx={108} cy={54} r={7} fill="#FF7A59" stroke="#FFFDF7" strokeWidth={2} />
        <g transform="translate(168 18)" className="menu-float">
          <rect
            x={4}
            y={10}
            width={26}
            height={18}
            rx={4}
            fill="#D9822B"
            stroke="#7A4414"
            strokeWidth={1.5}
          />
          <rect x={4} y={10} width={26} height={7} rx={2} fill="#F6C744" />
          <rect x={14} y={15} width={6} height={6} rx={1} fill="#FFFDF7" />
        </g>
        <Sparkle x={182} y={16} size={6} delay="0.3s" />
        <MiniSushi
          x={64}
          y={36}
          top="#D9A05B"
          stripeColor="#FFFDF7"
          plate="#B07A47"
          className="menu-wobble"
        />
      </>
    ),
  },

  raid: {
    bg: 'from-[#FFE0EC] via-[#FFF0F6] to-[#FFD1B8] dark:from-[#3A1E2A] dark:via-[#2C1A22] dark:to-[#3F231E]',
    art: (
      <>
        <g transform="translate(110 38)" className="menu-float">
          <path
            d="M-24 -6 C-34 -24 -12 -32 0 -24 C12 -32 34 -24 24 -6 Z"
            fill="#FFFDF7"
            stroke="#D8CFC0"
            strokeWidth={1.5}
          />
          <rect
            x={-20}
            y={-8}
            width={40}
            height={8}
            rx={2}
            fill="#FFFDF7"
            stroke="#D8CFC0"
            strokeWidth={1.2}
          />
          <circle cx={0} cy={14} r={18} fill="#F2C49B" />
          <g className="sushi-eyes">
            <circle cx={-6} cy={11} r={2} fill="#1F2A24" />
            <circle cx={6} cy={11} r={2} fill="#1F2A24" />
          </g>
          <path
            d="M-6 18 Q0 24 6 18"
            stroke="#1F2A24"
            strokeWidth={1.8}
            fill="none"
            strokeLinecap="round"
          />
        </g>
        <MiniSushi x={24} y={54} className="menu-wobble" />
        <MiniSushi
          x={152}
          y={54}
          top="#F6C744"
          stripeColor="#FFF2B2"
          plate="#2D6CDF"
          className="menu-wobble"
          style={{ '--float-delay': '0.5s' } as CSSProperties}
        />
        <Sparkle x={70} y={24} size={6} fill="#FF6B81" />
        <Sparkle x={152} y={24} size={6} fill="#FF6B81" delay="0.6s" />
      </>
    ),
  },

  sensei: {
    bg: 'from-[#F7E3D2] via-[#FDF3EA] to-[#EED1B8] dark:from-[#332219] dark:via-[#281C16] dark:to-[#3D271C]',
    art: (
      <>
        <path d="M18 30 Q110 8 202 30 L192 38 Q110 18 28 38 Z" fill="#8A3324" />
        <g className="menu-float">
          <rect
            x={32}
            y={46}
            width={24}
            height={24}
            rx={6}
            fill="#FFFDF7"
            stroke="#B07A47"
            strokeWidth={2}
          />
          <text
            x={44}
            y={63}
            textAnchor="middle"
            fontSize={13}
            fontWeight={700}
            fontFamily="var(--font-mono)"
            fill="#1F2A24"
          >
            A
          </text>
        </g>
        <g className="menu-float" style={{ '--float-delay': '0.6s' } as CSSProperties}>
          <rect
            x={164}
            y={46}
            width={24}
            height={24}
            rx={6}
            fill="#FFFDF7"
            stroke="#B07A47"
            strokeWidth={2}
          />
          <text
            x={176}
            y={63}
            textAnchor="middle"
            fontSize={13}
            fontWeight={700}
            fontFamily="var(--font-mono)"
            fill="#1F2A24"
          >
            J
          </text>
        </g>
        <g>
          <MiniSushi
            x={88}
            y={48}
            top="#FF8A65"
            plate="#8A3324"
            className="menu-float"
            style={{ '--float-delay': '0.3s' } as CSSProperties}
          />
          <rect
            x={95}
            y={56}
            width={30}
            height={4}
            rx={2}
            fill="#D9483B"
            className="menu-float"
            style={{ '--float-delay': '0.3s' } as CSSProperties}
          />
        </g>
      </>
    ),
  },

  boss: {
    bg: 'from-[#E5D4F8] via-[#F2E9FC] to-[#D4B8F2] dark:from-[#2C1B3E] dark:via-[#221730] dark:to-[#351F4B]',
    art: (
      <>
        <g transform="translate(116 10) scale(0.42)" className="boss-phase-2">
          <g fill="#8E5BB5">
            <path d="M40 140 C20 60 60 22 100 22 C140 22 180 60 160 140 C130 160 70 160 40 140 Z" />
            <circle cx={62} cy={50} r={8} fill="#B58AD6" />
            <circle cx={134} cy={44} r={10} fill="#B58AD6" />
          </g>
          <circle cx={76} cy={94} r={10} fill="#FFF8EF" stroke="#1F1A17" strokeWidth={4} />
          <circle cx={124} cy={94} r={10} fill="#FFF8EF" stroke="#1F1A17" strokeWidth={4} />
          <circle cx={76} cy={94} r={4} fill="#1F1A17" />
          <circle cx={124} cy={94} r={4} fill="#1F1A17" />
          <path
            d="M62 68 L90 82 M110 82 L138 68"
            stroke="#1F1A17"
            strokeWidth={6}
            strokeLinecap="round"
          />
        </g>
        <path
          d="M104 20 L92 40 L102 40 L94 58 L114 36 L104 36 Z"
          fill="#FFD600"
          className="menu-shimmer"
        />
        <MiniSushi x={32} y={50} plate="#8E5BB5" className="menu-wobble" />
        <path
          d="M84 56 L96 60 L94 74 L84 80 L74 74 L72 60 Z"
          fill="#7AA7FF"
          stroke="#2D6CDF"
          strokeWidth={1.8}
          className="menu-float"
        />
      </>
    ),
  },
};
