import React, { useEffect, useState, useRef } from 'react';

/**
 * A textarea component that synchronizes its content using Yjs (CRDT).
 * Provides conflict-free collaborative editing.
 */
const SharedTextArea = ({ sharedText, setTyping, className, rows, placeholder }) => {
  const [value, setValue] = useState(sharedText.toString());
  const textareaRef = useRef(null);
  const isLocalChange = useRef(false);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    const observer = (event) => {
      if (isLocalChange.current) return;
      setValue(sharedText.toString());
    };

    sharedText.observe(observer);
    setValue(sharedText.toString()); // Initial sync

    return () => {
      sharedText.unobserve(observer);
    };
  }, [sharedText]);

  const handleTyping = () => {
    if (!setTyping) return;
    setTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTyping(false);
    }, 2000);
  };

  const handleChange = (e) => {
    const newValue = e.target.value;
    const oldValue = value;
    
    isLocalChange.current = true;
    handleTyping();
    
    // Basic diffing to apply changes to Y.Text
    if (newValue.length > oldValue.length) {
      const char = newValue.charAt(e.target.selectionStart - 1);
      sharedText.insert(e.target.selectionStart - 1, char);
    } else if (newValue.length < oldValue.length) {
      sharedText.delete(e.target.selectionStart, 1);
    } else {
      sharedText.delete(0, sharedText.length);
      sharedText.insert(0, newValue);
    }

    setValue(newValue);
    
    setTimeout(() => {
      isLocalChange.current = false;
    }, 0);
  };

  return (
    <textarea
      ref={textareaRef}
      className={className}
      value={value}
      onChange={handleChange}
      onFocus={() => setTyping?.(true)}
      onBlur={() => setTyping?.(false)}
      rows={rows}
      placeholder={placeholder}
    />
  );
};


export default SharedTextArea;
