import React, { useState, useEffect } from 'react';

const SKILLS = [
  { id: 'beginner',     label: 'Beginner',     emoji: '🌱', desc: "I'm just starting out!" },
  { id: 'novice',       label: 'Novice',       emoji: '🌿', desc: 'I know a little bit.' },
  { id: 'intermediate', label: 'Intermediate', emoji: '🌳', desc: "I've coded before." },
];

export default function OnboardingScreen({ onComplete }) {
  const [phase, setPhase] = useState('fade');  // 'fade' | 'select' | 'confirm'
  const [selected, setSelected] = useState('beginner');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Slow fade-in as per spec
    const t = setTimeout(() => {
      setVisible(true);
      setTimeout(() => setPhase('select'), 1200);
    }, 200);
    return () => clearTimeout(t);
  }, []);

  const styles = {
    overlay: {
      position: 'fixed', inset: 0,
      background: 'radial-gradient(ellipse at 40% 40%, #0d2b0d 0%, #0d1117 70%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column',
      opacity: visible ? 1 : 0,
      transition: 'opacity 1.2s ease',
      padding: '24px',
      zIndex: 100,
    },
    logo: {
      fontFamily: 'Nunito, sans-serif',
      fontSize: '52px', fontWeight: 900,
      color: 'var(--temari-green)',
      letterSpacing: '-2px',
      marginBottom: '8px',
    },
    amharic: {
      fontSize: '20px',
      color: 'var(--temari-orange)',
      marginBottom: '36px',
      fontWeight: 700,
    },
    card: {
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      padding: '32px 40px',
      maxWidth: '520px',
      width: '100%',
      animation: phase === 'select' ? 'fadeIn 0.5s ease forwards' : 'none',
      opacity: phase === 'fade' ? 0 : 1,
    },
    h2: { fontSize: '22px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' },
    disclaimer: {
      background: 'var(--bg-panel)',
      border: '1px solid var(--temari-orange)',
      borderRadius: 'var(--radius-sm)',
      padding: '10px 14px',
      fontSize: '12px',
      color: 'var(--text-secondary)',
      marginBottom: '24px',
      lineHeight: 1.6,
    },
    skillGrid: { display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' },
    skillBtn: (id) => ({
      display: 'flex', alignItems: 'center', gap: '14px',
      padding: '14px 18px',
      background: selected === id ? 'var(--bg-active)' : 'var(--bg-elevated)',
      border: `2px solid ${selected === id ? 'var(--temari-green)' : 'var(--border)'}`,
      borderRadius: 'var(--radius-md)',
      cursor: 'pointer', textAlign: 'left',
      transition: 'all 150ms ease',
    }),
    emoji: { fontSize: '28px' },
    skillInfo: { flex: 1 },
    skillLabel: { fontWeight: 700, fontSize: '16px', color: 'var(--text-primary)' },
    skillDesc: { fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' },
    startBtn: {
      width: '100%', padding: '14px',
      background: 'var(--temari-green)', color: '#0d1117',
      fontWeight: 700, fontSize: '16px',
      borderRadius: 'var(--radius-md)',
      cursor: 'pointer', border: 'none',
      transition: 'background 150ms ease',
    },
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.logo}>Temari</div>
      <div style={styles.amharic}>ቴማሪ — Learn to Code</div>

      {phase !== 'fade' && (
        <div style={styles.card}>
          <h2 style={styles.h2}>👋 Welcome to Temari!</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '14px' }}>
            Temari helps you learn coding with an AI buddy. Let's set things up!
          </p>

          <div style={styles.disclaimer}>
            ℹ️ <strong style={{ color: 'var(--temari-orange)' }}>About AI:</strong>{' '}
            Temari uses an AI to help you with code suggestions. All data stays on your computer —
            nothing is uploaded to the cloud. The AI may make mistakes, so always review its suggestions!
          </div>

          <p style={{ fontWeight: 700, marginBottom: '12px' }}>What's your coding level?</p>
          <div style={styles.skillGrid}>
            {SKILLS.map(s => (
              <button key={s.id} style={styles.skillBtn(s.id)} onClick={() => setSelected(s.id)}>
                <span style={styles.emoji}>{s.emoji}</span>
                <div style={styles.skillInfo}>
                  <div style={styles.skillLabel}>{s.label}</div>
                  <div style={styles.skillDesc}>{s.desc}</div>
                </div>
                {selected === s.id && <span style={{ color: 'var(--temari-green)', fontSize: '20px' }}>✓</span>}
              </button>
            ))}
          </div>

          <button
            style={styles.startBtn}
            onMouseOver={e => e.target.style.background = 'var(--temari-green-bright)'}
            onMouseOut={e => e.target.style.background = 'var(--temari-green)'}
            onClick={() => onComplete(selected)}
          >
            Start Coding! 🚀
          </button>
        </div>
      )}
    </div>
  );
}
