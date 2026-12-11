import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Press, spring } from './Press.jsx';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [ask, setAsk] = useState(null);
  const id = useRef(0);

  const toast = useCallback((message, tone = 'ok') => {
    const key = ++id.current;
    setToasts((t) => [...t.slice(-2), { key, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), 2600);
  }, []);

  /** Resolves true when the user confirms. */
  const confirm = useCallback(
    (options) => new Promise((resolve) => setAsk({ ...options, resolve })),
    [],
  );

  const close = (answer) => {
    ask?.resolve(answer);
    setAsk(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.key}
              className={`toast toast-${t.tone}`}
              layout
              initial={{ y: -30, opacity: 0, scale: 0.8 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0, scale: 0.9 }}
              transition={spring}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {ask && (
          <motion.div
            className="backdrop center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => close(false)}
          >
            <motion.div
              className="dialog"
              role="alertdialog"
              aria-modal="true"
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={spring}
              onClick={(e) => e.stopPropagation()}
            >
              <h3>{ask.title}</h3>
              {ask.body && <p className="muted">{ask.body}</p>}
              <div className="dialog-actions">
                <Press className="btn ghost" onClick={() => close(false)}>
                  Cancel
                </Press>
                <Press className={`btn ${ask.danger ? 'danger' : 'primary'}`} onClick={() => close(true)} autoFocus>
                  {ask.action ?? 'OK'}
                </Press>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}
