import { motion, useDragControls } from 'motion/react';
import { useEffect } from 'react';
import { softSpring } from './Press.jsx';

/** Bottom sheet. Drag the handle down, tap outside or press Escape to close. Wrap in AnimatePresence. */
export function Sheet({ onClose, title, children, wide = false }) {
  const drag = useDragControls();

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className={`sheet ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={softSpring}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.8 }}
        onDragEnd={(_, info) => (info.offset.y > 120 || info.velocity.y > 600) && onClose()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" onPointerDown={(e) => drag.start(e)}>
          <span />
        </div>
        {title && <h2 className="sheet-title">{title}</h2>}
        <div className="sheet-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}
