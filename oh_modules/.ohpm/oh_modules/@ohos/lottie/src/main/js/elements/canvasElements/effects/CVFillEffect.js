function CVFillEffect(filterManager, elem) {
  this.filterManager = filterManager;
  this.canvasContext = elem.canvasContext;
  this.elem = elem;
}

CVFillEffect.prototype.applyAfterContent = function () {
  let colorProp = this.filterManager.effectElements[2];
  let opacityProp = this.filterManager.effectElements[6];
  if (!colorProp || !opacityProp) {
    return;
  }
  let color = colorProp.p.v;
  let opacity = opacityProp.p.v;
  if (!color || opacity <= 0) {
    return;
  }

  let r = Math.round(color[0] * 255);
  let g = Math.round(color[1] * 255);
  let b = Math.round(color[2] * 255);
  let a = (color[3] !== undefined ? color[3] : 1) * opacity;
  if (a <= 0) {
    return;
  }

  this.canvasContext.globalCompositeOperation = 'source-in';
  this.canvasContext.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  this.canvasContext.fillRect(-100000, -100000, 200000, 200000);
  this.canvasContext.globalCompositeOperation = 'source-over';
};

export default CVFillEffect;
