/** 0xff00aa as "#ff00aa". */
export const cssColor = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
