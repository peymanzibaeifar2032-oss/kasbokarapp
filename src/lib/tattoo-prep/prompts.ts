export type PrepTask = "design" | "extract" | "stencil" | "enhance";
export type StencilKind = "outline" | "shading" | "hatching";

const PAPER =
  "Pure flat white background. No paper texture, no border, no frame, no watermark, no letters, no signature, no skin, no arm, no body, no hands, no photo mockup.";

function versionLine(variation?: number) {
  if (!variation) return "";
  return ` This is alternative ${variation}. Keep the same subject and the same layout. Change only small line choices so the version is distinct and still usable on skin.`;
}

export function prepPrompt(input: {
  task: PrepTask;
  idea?: string;
  style?: string;
  colorMode?: string;
  stencilMode?: StencilKind;
  variation?: number;
}) {
  const idea = (input.idea || "").trim();
  const style = (input.style || "").trim();
  if (input.task === "enhance") {
    return [
      "Professionally restore this photograph.",
      "Raise sharpness, micro-detail, and clarity of the tattoo and the skin.",
      "Fix blur, noise, dull light, and harsh color casts.",
      "Keep the exact same person, pose, tattoo, crop, and framing.",
      "Do not redraw it as an illustration. Do not change the design. Do not add text, a watermark, or new objects.",
      "The result is a clean high-resolution photo of the same tattoo.",
    ].join(" ");
  }
  if (input.task === "extract") {
    return [
      "Extract only the tattoo artwork from the reference photograph and redraw it as a clean, finished black-and-grey design sheet.",
      "Remove the arm, skin, body, clothing, background, camera light, and photo grain completely.",
      "The result must be a sharp, professional tattoo design on pure white, ready to stencil.",
      "Every form is fully drawn and sharp. Use clean lines and controlled stipple or fine hatching for depth. No muddy areas, no airbrush fog, no leftover photo texture.",
      "Keep the exact proportions and composition of the original tattoo. Do not invent a different scene.",
      "Centered, with a clean white margin.",
      PAPER,
      idea ? `Subject note, only if it matches the photo: ${idea}.` : "Stay faithful to the tattoo in the photo.",
      versionLine(input.variation),
    ].join(" ");
  }
  if (input.task === "stencil") {
    const kind =
      input.stencilMode === "outline"
        ? "STENCIL TYPE outline: clean closed contour lines only. No fill, no dots, no hatching, no grey. Line weight is even and thick enough to tattoo. Pure black lines on pure white."
        : input.stencilMode === "hatching"
          ? "STENCIL TYPE hatching: crisp contour lines plus fine parallel and cross-hatch lines in every shadow. No grey wash, no smooth gradient, no stipple. Pure black on pure white."
          : "STENCIL TYPE shading: crisp contour lines plus dense stipple dots in every shadow. Dots are tight in dark areas and sparse in light areas. No grey wash and no smooth gradient. Pure black on pure white.";
    return [
      "Convert the reference photograph into a clean, professional thermal-transfer tattoo stencil.",
      "Black ink only on pure white paper. No color, no grey wash, no photo texture, no skin, no background objects.",
      kind,
      "The result must look like a high-quality printable stencil: sharp, clean lines, fully closed contours, no muddy areas, no leftover photo grain.",
      "Preserve the exact subject, pose, and proportions from the reference. Do not invent new elements or change the composition.",
      "Remove the arm, skin, clothing, and any background completely. The subject should float cleanly on white.",
      "Leave a small white margin around the design.",
      PAPER,
      idea ? `Subject note: ${idea}.` : "Stay completely faithful to the artwork in the reference photo.",
      versionLine(input.variation),
    ].join(" ");
  }
  const color =
    input.colorMode === "color"
      ? "Limited tattoo color may sit inside the forms. Shadows stay crisp, not airbrush fog."
      : "Black and grey ink only.";
  return [
    "Professional tattoo design sheet on pure white, finished enough to stencil the same day.",
    "Fully drawn forms, sharp readable lines, rich controlled shading.",
    "Not a rough doodle, not a photograph, not a mockup on skin, not a sparse sketch.",
    style ? `Style: ${style}.` : "Style: highly detailed black and grey tattoo design.",
    color,
    PAPER,
    `Idea: ${idea || "a custom tattoo design"}`,
    versionLine(input.variation),
  ].join(" ");
}
