// The film cartons used as category tabs. Small isometric-ish boxes,
// one printed design per category.
const ART = {
  fav: { face: '#c8281a', side: '#8e1a10', top: '#e2503f', ink:
    '<path d="M20 12.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L20 27.1l-5.9 3.2 1.3-6.5-4.9-4.5 6.6-.8z" fill="#fff"/>' },
  mine: { face: '#c9a06c', side: '#94704a', top: '#dcb98a', ink:
    '<path d="M7 14h26v14H7z" fill="#f6f1e6"/><path d="M11 19h18M11 23.500h11" stroke="#5a4631" stroke-width="1.6"/>' },
  roll: { face: '#f3bd1d', side: '#b5860a', top: '#ffd65c', ink:
    '<path d="M0 27h40v5H0z" fill="#c8281a"/><path d="M0 32h40v3H0z" fill="#1b1b1b"/><circle cx="20" cy="17" r="7" fill="#1b1b1b"/><circle cx="20" cy="17" r="2.6" fill="#f3bd1d"/>' },
  summer: { face: '#f08a2c', side: '#ad5a12', top: '#ffae62', ink:
    '<path d="M8 28a12 12 0 0124 0z" fill="#fff3d6"/><path d="M0 28h40v10H0z" fill="#1d7f94"/><path d="M4 32.500h32" stroke="#fff3d6" stroke-width="1.4"/>' },
  bw: { face: '#efede8', side: '#a9a6a0', top: '#ffffff', ink:
    '<path d="M20 6h20v32H20z" fill="#1b1b1b"/><path d="M20 14a8 8 0 010 16z" fill="#efede8"/><path d="M20 14a8 8 0 000 16z" fill="#1b1b1b"/>' },
  night: { face: '#1f3f8f', side: '#12275e', top: '#3f63bd', ink:
    '<path d="M0 29h40v3H0z" fill="#37c3c9"/><path d="M0 33h40v2H0z" fill="#e5483a"/><path d="M24.5 11.500a7.5 7.5 0 100 11 8.5 8.5 0 010-11z" fill="#fff"/>' },
  web: { face: '#cfd4d9', side: '#8d949b', top: '#eef1f4', ink:
    '<path d="M8 12h6v6H8zM20 12h6v6h-6zM14 18h6v6h-6zM26 18h6v6h-6zM8 24h6v6H8zM20 24h6v6h-6z" fill="#3557d6"/>' },
};
export function boxArt(id) {
  const a = ART[id];
  return `<svg viewBox="0 0 47 39" aria-hidden="true"><path d="M0 6L6 .500h41L40 6z" fill="${a.top}"/><path d="M40 6l7-5.500v32L40 38z" fill="${a.side}"/><path d="M0 6h40v32H0z" fill="${a.face}"/>${a.ink}</svg>`;
}
