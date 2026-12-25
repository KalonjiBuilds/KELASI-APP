export const defaultBranding = {
  primaryColor: "#12307e",
  secondaryColor: "#2563eb",
} as const;

export function isHexColor(value: string) {
  return /^#[\da-f]{6}$/i.test(value);
}

function relativeLuminance(hex: string) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function readableTextColor(background: string) {
  if (!isHexColor(background)) return "#ffffff";
  const luminance = relativeLuminance(background);
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkLuminance = relativeLuminance("#111827");
  const darkContrast = (luminance + 0.05) / (darkLuminance + 0.05);
  return darkContrast >= whiteContrast ? "#111827" : "#ffffff";
}
