import { MathUtils, Vector2 } from "three";

// The normal flight camera is rebuilt every frame. Apply a temporary crane
// move in its local axes, leaving the pilot's position and flight aim intact.
export function frameArrival(camera, position, body, seconds, first) {
  const ease = MathUtils.smoothstep;
  const blend = ease(seconds, 0, 1.9) * (1 - ease(seconds, 3.4, 5.35));
  if (!blend) return;
  const vertical = Math.tan(MathUtils.degToRad(camera.fov / 2));
  const horizontal = vertical * camera.aspect;
  const pan = ease(seconds, 0, 5.35);
  const normal = camera.quaternion.clone();
  if (!first) {
    // Scale the dolly with the chase boom, even at tiny moons.
    const boom = camera.position.distanceTo(position);
    camera.translateX(boom * Math.min(horizontal, 1.2) * (1.2 - 0.55 * pan) * blend);
    camera.translateY(boom * vertical * (0.22 - 0.55 * pan) * blend);
    camera.translateZ(boom * 0.28 * blend);
  }
  camera.lookAt(body.position);
  camera.rotateY(Math.atan(Math.min(horizontal * 0.18, 0.17) * (1 - 0.35 * pan)));
  camera.rotateX(-Math.atan(vertical * (0.08 + 0.08 * pan)));
  camera.quaternion.slerp(normal, 1 - blend);
}

// Render a wider field of view on phones instead of cropping the portrait frame.
// Restore the live buffer synchronously, before the next screen render.
export async function capturePhoto(renderer, camera, logo, name, distance, draw) {
  const canvas = renderer.domElement;
  const photo = document.createElement("canvas");
  const width = (photo.width = 1920);
  const height = (photo.height = 1080);
  const ctx = photo.getContext("2d");
  const sizeBefore = renderer.getSize(new Vector2());
  const ratio = renderer.getPixelRatio();
  const lens = camera.clone();
  lens.aspect = width / height;
  lens.updateProjectionMatrix();
  try {
    renderer.setDrawingBufferSize(width, height, 1);
    draw(lens);
    ctx.drawImage(canvas, 0, 0);
  } finally {
    renderer.setDrawingBufferSize(sizeBefore.x, sizeBefore.y, ratio);
  }
  const styles = getComputedStyle(canvas);
  const titleFont = styles.getPropertyValue("--font-display").trim() || "Georgia";
  const detailFont = styles.getPropertyValue("--font-mono").trim() || "monospace";
  const title = "500 88px " + titleFont;
  const details = "400 22px " + detailFont;
  await Promise.all([logo.decode(), document.fonts.load(title), document.fonts.load(details)]);
  const shade = ctx.createLinearGradient(0, height - 340, 0, height);
  shade.addColorStop(0, "transparent");
  shade.addColorStop(1, "rgba(1, 5, 14, 0.78)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, height - 340, width, 340);
  const margin = 68;
  const size = 92;
  const baseline = height - margin;
  ctx.fillStyle = "#fffaf4";
  ctx.font = title;
  ctx.letterSpacing = "-1.5px";
  ctx.fillText(name, margin, baseline - 51, width - 3 * margin - size);
  ctx.fillStyle = "#ffad78";
  ctx.fillRect(margin, baseline - 10, 64, 2);
  ctx.font = details;
  ctx.letterSpacing = "3px";
  ctx.fillStyle = "#d6e5f6";
  ctx.fillText(distance.toUpperCase(), margin + 84, baseline);
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = "#000b";
  ctx.shadowBlur = size * 0.13;
  ctx.drawImage(logo, width - size - margin, height - size - margin, size, size);
  const blob = await new Promise((resolve) => photo.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not encode photo");
  const filename = name.replace(/[^a-z0-9-]+/gi, "-") + "-" + Date.now() + ".png";
  return { name, file: new File([blob], filename, { type: "image/png" }) };
}
