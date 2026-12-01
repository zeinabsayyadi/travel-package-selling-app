import { ImageResponse } from 'next/og';

export function createAppleIconResponse() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 40,
        background: '#123e3c',
      }}
    >
      <svg width="112" height="112" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="23" stroke="#f3c76c" strokeWidth="2" />
        <path d="m39 21-5 13-11 7 5-13z" fill="#f3c76c" />
        <circle cx="32" cy="32" r="2.5" fill="#f8faf6" />
      </svg>
    </div>,
    { width: 180, height: 180 },
  );
}
