interface AccentColorProviderProps {
  accentColor: string;
  children: React.ReactNode;
}

function hexToRgbValues(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 59, g: 130, b: 246 };
}

export function AccentColorProvider({ accentColor, children }: AccentColorProviderProps) {
  const { r, g, b } = hexToRgbValues(accentColor);
  const accentRgb = `${r}, ${g}, ${b}`;
  const lighterRgb = `${Math.min(255, Math.round(r + (255 - r) * 0.4))}, ${Math.min(255, Math.round(g + (255 - g) * 0.4))}, ${Math.min(255, Math.round(b + (255 - b) * 0.4))}`;

  const css = `:root{--accent-color:${accentColor};--accent-rgb:${accentRgb};--accent-lighter-rgb:${lighterRgb};}`;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {children}
    </>
  );
}
