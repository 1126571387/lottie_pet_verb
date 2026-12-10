import {
  createSizedArray,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/arrays';

import ShapePropertyFactory from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/shapes/ShapeProperty';
import MaskElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/mask';

let maskCompositeMap = {
  'a': 'source-over',
  's': 'destination-out',
  'i': 'destination-in',
  'd': 'xor',
  'f': 'xor',
};

function CVMaskElement(data, element) {
  this.data = data;
  this.element = element;
  this.masksProperties = this.data.masksProperties || [];
  this.viewData = createSizedArray(this.masksProperties.length);
  let i;
  let len = this.masksProperties.length;
  let hasMasks = false;
  for (i = 0; i < len; i += 1) {
    if (this.masksProperties[i].mode !== 'n') {
      hasMasks = true;
    }
    this.viewData[i] = ShapePropertyFactory.getShapeProp(this.element, this.masksProperties[i], 3);
  }
  this.hasMasks = hasMasks;
  if (hasMasks) {
    this.element.addRenderableComponent(this);
  }
}

CVMaskElement.prototype.renderFrame = function () {
};

CVMaskElement.prototype.isAllAddMode = function () {
  if (!this.hasMasks) {
    return false;
  }
  let i;
  let len = this.masksProperties.length;
  for (i = 0; i < len; i += 1) {
    let mode = this.masksProperties[i].mode;
    if (mode === 'n') {
      continue;
    }
    if (mode !== 'a' || this.masksProperties[i].inv) {
      return false;
    }
  }
  return true;
};

CVMaskElement.prototype.applyClipMask = function (ctx) {
  if (!this.hasMasks) {
    return;
  }
  let hasClip = false;
  let i;
  let len = this.masksProperties.length;
  ctx.beginPath();
  for (i = 0; i < len; i += 1) {
    let mode = this.masksProperties[i].mode;
    if (mode === 'n') {
      continue;
    }
    let data = this.viewData[i].v;
    if (!data || !data.v || data.v.length === 0) {
      continue;
    }
    this._buildMaskPath(ctx, data);
    hasClip = true;
  }
  if (hasClip) {
    ctx.clip();
  }
};

CVMaskElement.prototype.renderMaskAlpha = function () {
  if (!this.hasMasks) {
    return;
  }
  let ctx = this.element.canvasContext;
  let i;
  let len = this.masksProperties.length;
  let isFirst = true;

  for (i = 0; i < len; i += 1) {
    let mode = this.masksProperties[i].mode;
    if (mode === 'n') {
      continue;
    }
    let data = this.viewData[i].v;
    if (!data || !data.v || data.v.length === 0) {
      continue;
    }
    let inv = this.masksProperties[i].inv;

    let buildComplement = inv;
    if (isFirst && mode === 's') {
      buildComplement = !inv;
    }

    let compositeOp;
    if (isFirst) {
      compositeOp = 'source-over';
    } else {
      compositeOp = maskCompositeMap[mode] || 'source-over';
    }

    if (buildComplement) {
      ctx.globalCompositeOperation = compositeOp;
      ctx.saveLayer();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-100000, -100000, 200000, 200000);
      ctx.globalCompositeOperation = 'destination-out';
      this._fillMaskPath(ctx, data);
      ctx.restoreLayer();
    } else if (compositeOp === 'destination-in') {
      ctx.globalCompositeOperation = compositeOp;
      ctx.saveLayer();
      ctx.globalCompositeOperation = 'source-over';
      this._fillMaskPath(ctx, data);
      ctx.restoreLayer();
    } else {
      ctx.globalCompositeOperation = compositeOp;
      this._fillMaskPath(ctx, data);
    }

    isFirst = false;
  }

  ctx.globalCompositeOperation = 'source-over';
};

CVMaskElement.prototype._buildMaskPath = function (ctx, data) {
  ctx.moveTo(data.v[0][0], data.v[0][1]);
  let j;
  let jLen = data._length;
  for (j = 1; j < jLen; j += 1) {
    ctx.bezierCurveTo(
      data.o[j - 1][0], data.o[j - 1][1],
      data.i[j][0], data.i[j][1],
      data.v[j][0], data.v[j][1]
    );
  }
  ctx.bezierCurveTo(
    data.o[j - 1][0], data.o[j - 1][1],
    data.i[0][0], data.i[0][1],
    data.v[0][0], data.v[0][1]
  );
};

CVMaskElement.prototype._fillMaskPath = function (ctx, data) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  this._buildMaskPath(ctx, data);
  ctx.fill();
};

CVMaskElement.prototype.getMaskProperty = MaskElement.prototype.getMaskProperty;

CVMaskElement.prototype.destroy = function () {
  this.element = null;
};

export default CVMaskElement;
