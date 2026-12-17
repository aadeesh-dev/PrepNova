"use client";

import * as React from "react";

interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

interface PopoverTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

interface PopoverContentProps {
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
}

interface PopoverContextType {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerElement: HTMLElement | null;
  setTriggerElement: (element: HTMLElement | null) => void;
}

const PopoverContext = React.createContext<PopoverContextType>({
  open: false,
  onOpenChange: () => {},
  triggerElement: null,
  setTriggerElement: () => {},
});

export function Popover({ open, onOpenChange, children }: PopoverProps) {
  const [triggerElement, setTriggerElement] = React.useState<HTMLElement | null>(null);

  const contextValue = React.useMemo(() => ({
    open,
    onOpenChange,
    triggerElement,
    setTriggerElement,
  }), [open, onOpenChange, triggerElement]);

  return (
    <PopoverContext.Provider value={contextValue}>
      {children}
    </PopoverContext.Provider>
  );
}

export function PopoverTrigger({ children, asChild }: PopoverTriggerProps) {
  const { onOpenChange, setTriggerElement } = React.useContext(PopoverContext);
  const localRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setTriggerElement(localRef.current);
    return () => setTriggerElement(null);
  }, [setTriggerElement]);

  const handleClick = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenChange(true);
  }, [onOpenChange]);

  // Always use wrapper div to avoid cloneElement issues
  return (
    <div 
      ref={localRef} 
      onClick={handleClick} 
      style={asChild ? { display: 'contents' } : undefined}
    >
      {children}
    </div>
  );
}

export function PopoverContent({
  children,
  align = "center",
  side = "top",
  className = "",
}: PopoverContentProps) {
  const { open, onOpenChange, triggerElement } = React.useContext(PopoverContext);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [position, setPosition] = React.useState({ top: 0, left: 0 });

  React.useEffect(() => {
    if (open && triggerElement && contentRef.current) {
      const triggerRect = triggerElement.getBoundingClientRect();
      const contentRect = contentRef.current.getBoundingClientRect();
      
      let top = 0;
      let left = 0;

      if (side === "top") {
        top = triggerRect.top - contentRect.height - 4;
      } else if (side === "bottom") {
        top = triggerRect.bottom + 4;
      }

      if (align === "start") {
        left = triggerRect.left;
      } else if (align === "end") {
        left = triggerRect.right - contentRect.width;
      } else {
        left = triggerRect.left + (triggerRect.width - contentRect.width) / 2;
      }

      const padding = 8;
      if (left < padding) left = padding;
      if (left + contentRect.width > window.innerWidth - padding) {
        left = window.innerWidth - contentRect.width - padding;
      }
      if (top < padding) top = padding;

      setPosition({ top, left });
    }
  }, [open, side, align, triggerElement]);

  React.useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        contentRef.current &&
        !contentRef.current.contains(e.target as Node) &&
        triggerElement &&
        !triggerElement.contains(e.target as Node)
      ) {
        onOpenChange(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onOpenChange, triggerElement]);

  if (!open) return null;

  return (
    <div
      ref={contentRef}
      className={`fixed z-50 animate-in fade-in-0 zoom-in-95 ${className}`}
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
      }}
    >
      {children}
    </div>
  );
}
