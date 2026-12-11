import { useState } from 'react';
import { motion } from 'motion/react';
import { useVault } from '../state/VaultContext.jsx';
import { Press, spring } from '../ui/Press.jsx';
import { Avatar } from '../ui/Tags.jsx';
import { MEMBERS } from '../lib/tags.js';

function Frame({ children }) {
  return (
    <div className="login">
      <div className="orbs" aria-hidden="true">
        <span className="orb a" />
        <span className="orb b" />
        <span className="orb c" />
      </div>
      <motion.div
        className="login-card"
        initial={{ opacity: 0, y: 40, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
      >
        <motion.img
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="Chain Gang"
          className="login-logo"
          initial={{ rotate: -12, scale: 0.6 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ ...spring, delay: 0.1 }}
        />
        <h1 className="login-title">The Vault</h1>
        {children}
      </motion.div>
    </div>
  );
}

/** Shown after an invite or reset-password link: the member picks a password. */
export function SetPassword() {
  const { setPassword } = useVault();
  const [password, setPw] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <Frame>
      <p className="muted">Welcome in. Pick a password for next time.</p>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await setPassword(password);
          } catch (err) {
            setError(err.message);
            setBusy(false);
          }
        }}
      >
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          placeholder="New password (8+ characters)"
          minLength={8}
          value={password}
          onChange={(e) => setPw(e.target.value)}
          required
        />
        <Press className="btn primary big" type="submit" disabled={busy || password.length < 8} scale={0.95}>
          Save password
        </Press>
      </form>
      {error && <p className="error">{error}</p>}
    </Frame>
  );
}

export function Login() {
  const { mode, signIn, sendPasswordReset, error: loadError } = useVault();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const forgot = async () => {
    if (!email.trim()) {
      setError('Type your email first, then tap "Forgot password?".');
      return;
    }
    try {
      await sendPasswordReset(email.trim());
      setError(null);
      setNotice('Check your email for a link to set a new password.');
    } catch (e) {
      setError(e.message);
    }
  };

  const go = async (credentials) => {
    setBusy(true);
    setError(null);
    try {
      await signIn(credentials);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Frame>
        <p className="muted">Chain Gang only. Every track, every version, one place.</p>

        {mode === 'supabase' ? (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              go({ email: email.trim(), password });
            }}
          >
            <input
              className="input"
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Press className="btn primary big" type="submit" disabled={busy} scale={0.95}>
              {busy ? 'Opening…' : 'Open the Vault'}
            </Press>
            <button type="button" className="link-btn" onClick={forgot}>
              Forgot password?
            </button>
          </form>
        ) : (
          <>
            <p className="demo-note">Demo mode: pick who you are. Songs stay in this browser.</p>
            <div className="member-grid">
              {MEMBERS.map((m, i) => (
                <motion.button
                  key={m.id}
                  type="button"
                  className="member"
                  style={{ '--c': m.color }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...spring, delay: 0.15 + i * 0.05 }}
                  whileTap={{ scale: 0.9 }}
                  whileHover={{ y: -4 }}
                  disabled={busy}
                  onClick={() => go({ artist: m.id })}
                >
                  <Avatar artist={m.id} size={52} />
                  <span>{m.name}</span>
                </motion.button>
              ))}
            </div>
            {busy && <p className="muted small">Filling the Vault with demo tracks…</p>}
          </>
        )}
        {notice && <p className="demo-note">{notice}</p>}
        {(error || loadError) && <p className="error">{error || loadError}</p>}
    </Frame>
  );
}
