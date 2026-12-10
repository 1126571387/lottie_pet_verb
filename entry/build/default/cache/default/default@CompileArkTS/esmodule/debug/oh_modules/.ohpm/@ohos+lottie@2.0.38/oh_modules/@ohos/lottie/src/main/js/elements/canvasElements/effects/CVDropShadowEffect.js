function CVDropShadowEffect(filterManager, elem) {
  this.filterManager = filterManager;
  this.canvasContext = elem.canvasContext;
  this.elem = elem;
}

// 标记本效果需要把图层缓冲区裁剪到内容 bbox（由 CVBaseElement 在 saveLayer 时处理），
// 与 SVG 渲染器 filterSize=100% 的裁剪一致：圆角形状只在圆角处透出阴影。
CVDropShadowEffect.prototype.clipToContent = true;

// Drop Shadow 效果（ty:25）：用 canvas 2D 原生阴影在内容下方绘制偏移、模糊、着色的阴影。
// 阴影状态由 CVBaseElement.renderFrame 在内容绘制后统一重置，避免泄漏。
// 配合 saveLayer(bbox) 把缓冲区裁剪到内容 bbox，阴影被裁到 bbox 内 → 仅圆角处透出。
CVDropShadowEffect.prototype.applyBeforeContent = function () {
  let colorProp = this.filterManager.effectElements[0];
  let opacityProp = this.filterManager.effectElements[1];
  let dirProp = this.filterManager.effectElements[2];
  let distProp = this.filterManager.effectElements[3];
  let softProp = this.filterManager.effectElements[4];
  if (!colorProp || !opacityProp || !dirProp || !distProp || !softProp) {
    return;
  }
  let color = colorProp.p.v;
  let opacity = opacityProp.p.v;
  if (!color || opacity <= 0) {
    return;
  }
  let direction = dirProp.p.v;
  let distance = distProp.p.v;
  let softness = softProp.p.v;

  let r = Math.round(color[0] * 255);
  let g = Math.round(color[1] * 255);
  let b = Math.round(color[2] * 255);
  let a = (color[3] !== undefined ? color[3] : 1) * (opacity / 255);
  // 与 SVGDropShadowEffect 对齐：angle = (direction - 90) * deg2rad
  let angle = (direction - 90) * Math.PI / 180;
  this.canvasContext.shadowColor = 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  // canvas shadowBlur 近似映射 SVG feGaussianBlur stdDeviation = softness / 4
  this.canvasContext.shadowBlur = softness / 2;
  this.canvasContext.shadowOffsetX = distance * Math.cos(angle);
  this.canvasContext.shadowOffsetY = distance * Math.sin(angle);
};

export default CVDropShadowEffect;
