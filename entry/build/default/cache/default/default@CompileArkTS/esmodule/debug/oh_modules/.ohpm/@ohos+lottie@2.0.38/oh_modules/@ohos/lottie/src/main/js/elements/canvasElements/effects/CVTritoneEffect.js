import {
  extendPrototype,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/functionExtensions';
import CVBasePixelEffect from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/canvasElements/effects/CVBasePixelEffect';

// Tritone 效果（ty:23）：将图层按亮度经三色渐变重映射——
// luma 0 → color3(阴影)、luma 0.5 → color2(中间调)、luma 1 → color1(高光)，
// 每通道独立插值，alpha 不变。对标 SVG 版 feColorMatrix(亮度) + feComponentTransfer(table)。
function CVTritoneEffect(filterManager, elem) {
  CVBasePixelEffect.call(this, filterManager, elem);
}

extendPrototype([CVBasePixelEffect], CVTritoneEffect);

CVTritoneEffect.prototype.applyAfterContent = function () {
  let e = this.filterManager.effectElements;
  if (!e || !e[0] || !e[1] || !e[2]) {
    return;
  }
  let c1 = e[0].p.v; // 高光（luma 1）
  let c2 = e[1].p.v; // 中间调（luma 0.5）
  let c3 = e[2].p.v; // 阴影（luma 0）
  if (!c1 || !c2 || !c3) {
    return;
  }
  let paramSig = 'tri|' + colorSig(c1) + '|' + colorSig(c2) + '|' + colorSig(c3);
  this._applyPerPixel(paramSig, function (data) {
    let c1r = c1[0];
    let c1g = c1[1];
    let c1b = c1[2];
    let c2r = c2[0];
    let c2g = c2[1];
    let c2b = c2[2];
    let c3r = c3[0];
    let c3g = c3[1];
    let c3b = c3[2];
    let i;
    let len = data.length;
    for (i = 0; i < len; i += 4) {
      if (data[i + 3] === 0) {
        continue;
      }
      // 与 SVG feColorMatrix 的 0.3333 权重一致
      let luma = (data[i] + data[i + 1] + data[i + 2]) / 3 / 255; // 0-1
      let r;
      let g;
      let b;
      if (luma <= 0.5) {
        let t = luma / 0.5;
        let inv = 1 - t;
        r = c3r * inv + c2r * t;
        g = c3g * inv + c2g * t;
        b = c3b * inv + c2b * t;
      } else {
        let t = (luma - 0.5) / 0.5;
        let inv = 1 - t;
        r = c2r * inv + c1r * t;
        g = c2g * inv + c1g * t;
        b = c2b * inv + c1b * t;
      }
      data[i] = r * 255;
      data[i + 1] = g * 255;
      data[i + 2] = b * 255;
    }
  });
};

function colorSig(c) {
  return c[0] + ',' + c[1] + ',' + c[2] + ',' + (c[3] !== undefined ? c[3] : 1);
}

export default CVTritoneEffect;
