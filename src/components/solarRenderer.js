import * as T from "three";
import { catalog, names } from "./universeCatalog";

// Use the same pixel positions as the orbit paths and interactive markers.
export function solarRenderer(worlds, populate) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x060d1a);
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 500);
  camera.far = 2000;
  camera.position.z = 1000;
  const light = new T.PointLight(0xfff2dc, 3.3, 0, 0);
  scene.add(light, new T.AmbientLight(0xe4edff, 1.1));
  const rotation = new T.Quaternion();
  const angles = new T.Euler();
  const models = new Map();
  const materials = [];
  const draw = (renderer, { w, h, items, points }, { tilt, yaw }) => {
    camera.right = w;
    camera.top = h;
    camera.updateProjectionMatrix();
    rotation.setFromEuler(angles.set(tilt, -yaw, 0));
    const exoplanet = items.find(({ name, model }) => model && catalog[name].type === "Exoplanet");
    const [sx, sy] = points[exoplanet ? names.indexOf(catalog[exoplanet.name].parent) : 10];
    light.color.set(exoplanet ? 0xffc49b : 0xfff2dc);
    light.position.set(sx, h - sy, 250);
    for (const model of models.values()) model.visible = false;
    for (const { i, name, x, y, diameter, model: resolved } of items) {
      if (!resolved) continue;
      const source = worlds[i];
      if (!models.has(i)) {
        if (!source.children.length) populate(source);
        const model = source.clone();
        if (catalog[name].type === "Black hole") {
          const disk = model.children[0].children[0];
          disk.material = disk.material.clone();
          disk.material.uniforms.preview.value = true;
          disk.material.uniforms.skyMap.value = null;
          materials.push(disk.material);
        }
        scene.add(model);
        models.set(i, model);
      }
      const body = models.get(i);
      body.visible = true;
      body.position.set(x, h - y, 0);
      body.scale.setScalar(diameter / (catalog[name].type === "Black hole" ? 4 : 2));
      body.quaternion.multiplyQuaternions(rotation, source.quaternion);
      body.children[0].rotation.copy(source.children[0].rotation);
      if (name === "Earth") body.children[1].rotation.copy(source.children[1].rotation);
    }
    renderer.render(scene, camera);
  };
  draw.dispose = () => materials.forEach((material) => material.dispose());
  return draw;
}
