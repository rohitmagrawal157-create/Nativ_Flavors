'use client'

import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'

function PageLoading() {
  return (
    <div className="nf-load" role="status" aria-live="polite" aria-label="Loading Native Flavours">
      <div className="nf-load-mark" aria-hidden="true">
        <span className="nf-load-ring" />
      </div>
      <p className="nf-load-name">Native Flavours</p>
      <p className="nf-load-note">
        Loading
        <span className="nf-load-dots" aria-hidden="true"><i /><i /><i /></span>
      </p>
      <style>{`
        .nf-load {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 16px;
          margin: 0;
          background: #F6F3EE;
          color: #2F4A3A;
          font-family: var(--font-poppins), Poppins, system-ui, sans-serif;
        }
        .nf-load-mark {
          width: 64px;
          height: 64px;
          display: grid;
          place-items: center;
        }
        .nf-load-ring {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          border: 3px solid rgba(47, 74, 58, 0.16);
          border-top-color: #2F4A3A;
          border-right-color: #C7922E;
          animation: nfLoadSpin 0.85s linear infinite;
        }
        .nf-load-name {
          margin: 4px 0 0;
          font-family: var(--font-playfair), "Playfair Display", Georgia, serif;
          font-size: 28px;
          font-weight: 600;
          line-height: 1.2;
        }
        .nf-load-note {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          color: #6E736F;
          font-size: 13px;
          font-weight: 500;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }
        .nf-load-dots { display: inline-flex; align-items: center; gap: 4px; }
        .nf-load-dots i {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #C7922E;
          animation: nfLoadDot 1s ease-in-out infinite;
        }
        .nf-load-dots i:nth-child(2) { animation-delay: 0.15s; }
        .nf-load-dots i:nth-child(3) { animation-delay: 0.3s; }
        @keyframes nfLoadSpin { to { transform: rotate(360deg); } }
        @keyframes nfLoadDot {
          0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-3px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .nf-load-ring, .nf-load-dots i { animation: none; }
          .nf-load-dots i { opacity: 1; }
        }
      `}</style>
    </div>
  )
}

/** Load an existing page only in the browser. These screens read localStorage during render. */
export function clientPage(loader: () => Promise<{ default: ComponentType }>) {
  return dynamic(loader, { ssr: false, loading: PageLoading })
}
