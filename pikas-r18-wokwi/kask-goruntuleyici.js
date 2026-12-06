import {
  AmbientLight, DirectionalLight, DoubleSide, Mesh, MeshStandardMaterial, PerspectiveCamera,
  Scene, Spherical, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

const modelUrl = new URL("./PIKAS_R16_Kask_ve_Moduler_Kulaklik_3B.stl", import.meta.url);
const startPosition = new Vector3(3.25, 1.65, 2.8);

export async function createHelmetViewer(stage, status, resetButton, buttons) {
  const geometry = await new STLLoader().loadAsync(modelUrl.href);
  // CAD is Z-up, while the on-screen scene is Y-up.
  geometry.rotateX(-Math.PI / 2);
  geometry.center();
  geometry.computeBoundingSphere();
  const radius = geometry.boundingSphere?.radius;
  if (!Number.isFinite(radius) || radius <= 0) throw new Error("Empty STL");
  geometry.scale(1 / radius, 1 / radius, 1 / radius);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute("aria-label", "Döndürülebilir PİKAS R16 kask modeli");
  stage.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.05, 40);
  camera.position.copy(startPosition);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 2.2;
  controls.maxDistance = 7.5;

  const key = new DirectionalLight(0xffe2df, 2.7);
  key.position.set(3, 4, 5);
  const fill = new DirectionalLight(0xa4b9de, 1.7);
  fill.position.set(-4, 2, -1);
  scene.add(new AmbientLight(0xffffff, 0.85), key, fill);
  scene.add(new Mesh(geometry, new MeshStandardMaterial({
    color: 0xcc3642, roughness: 0.63, metalness: 0.08, side: DoubleSide,
  })));

  function draw() {
    renderer.render(scene, camera);
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }
  controls.addEventListener("change", draw);
  new ResizeObserver(resize).observe(stage);
  resetButton.addEventListener("click", () => {
    camera.position.copy(startPosition);
    controls.update();
    draw();
  });
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const position = new Spherical().setFromVector3(camera.position);
      position.theta += Number(button.dataset.modelTurn);
      camera.position.setFromSpherical(position);
      controls.update();
      draw();
    });
    button.disabled = false;
  }
  resetButton.disabled = false;
  controls.update();
  resize();
  stage.dataset.modelState = "ready";
  status.textContent = "Sürükleyerek döndürün. İki parmakla veya fare tekerleğiyle yakınlaştırın.";
  return { resize };
}
