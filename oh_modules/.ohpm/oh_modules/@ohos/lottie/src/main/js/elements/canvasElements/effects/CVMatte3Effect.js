// Matte3 / Set Matte 效果（ty:28）：把指定图层的填充形状作为本图层的 alpha 遮罩。
// canvas 渲染器无 setMatte 机制，故此处仅暴露目标图层（getMatteElement），
// 实际裁剪由 CVBaseElement._beginLayerRender 在 saveLayer 之后用 ctx.clip 完成
// （与 tt track matte 走同一 clip 路径，确保带 Fill 等效果的图层内容也被裁剪）。
// 仅处理非反转遮罩（Invert Matte=0）；反转遮罩需要取补集，clip 无法实现，返回 null 跳过。
// 对于不透明填充，Alpha/Luma/Red 等通道遮罩区域都等于填充形状，故按 alpha 遮罩处理。
function CVMatte3Effect(filterManager, elem) {
  this.filterManager = filterManager;
  this.elem = elem;
}

// 返回遮罩目标图层元素，或 null（反转/无目标/目标不可用时）。
// 由 CVBaseElement.prepareLayer 在每帧查询。
CVMatte3Effect.prototype.getMatteElement = function () {
  let e = this.filterManager.effectElements;
  if (!e || !e[0] || !e[0].p) {
    return null;
  }
  // Invert Matte（param[2]）：反转时无法用 clip 取补集，跳过
  if (e[2] && e[2].p && e[2].p.v === 1) {
    return null;
  }
  let targetInd = e[0].p.v;
  if (targetInd == null) {
    return null;
  }
  let comp = this.elem.comp;
  if (!comp || typeof comp.getElementById !== 'function') {
    return null;
  }
  return comp.getElementById(targetInd);
};

// 占位：matte 通过 getMatteElement 由 CVBaseElement 处理，此处无需绘制。
CVMatte3Effect.prototype.renderFrame = function () {};

export default CVMatte3Effect;
