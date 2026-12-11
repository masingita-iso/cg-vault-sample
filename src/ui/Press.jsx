import { motion } from 'motion/react';
import { forwardRef } from 'react';

// Springy settings used across the app.
export const spring = { type: 'spring', stiffness: 520, damping: 26 };
export const softSpring = { type: 'spring', stiffness: 300, damping: 30 };

/** A button that squashes on press and springs back. */
export const Press = forwardRef(function Press({ className = '', scale = 0.92, children, ...props }, ref) {
  return (
    <motion.button
      ref={ref}
      type="button"
      className={className}
      whileTap={{ scale }}
      whileHover={{ scale: 1.03 }}
      transition={spring}
      {...props}
    >
      {children}
    </motion.button>
  );
});
