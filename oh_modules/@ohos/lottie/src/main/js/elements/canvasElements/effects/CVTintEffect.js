function CVTintEffect(filterManager, elem) {
  this.filterManager = filterManager;
  this.canvasContext = elem.canvasContext;
  this.elem = elem;
  this._cachedImageData = null;
  this._cachedRect = null;
  this._cachedParamSig = '';
}

// Tint 效果（ty:20）：将图层按亮度从 Map Black To 线性映射到 Map White To，
// 并按 Amount to Tint 在原图与映射结果间混合。
// 黑白映射色相同时等价于整体重绘为该颜色（保持形状与 alpha），与 AE Tint 一致。
CVTintEffect.prototype.applyAfterContent = function () {
  let blackProp = this.filterManager.effectElements[0];
  let whiteProp = this.filterManager.effectElements[1];
  let amountProp = this.filterManager.effectElements[2];
  if (!blackProp || !whiteProp || !amountProp) {
    return;
  }
  let colorBlack = blackProp.p.v;
  let colorWhite = whiteProp.p.v;
  let amount = amountProp.p.v / 100;
  if (!colorBlack || !colorWhite || amount <= 0) {
    return;
  }

  // 黑白映射色相同且为全量时，直接整体重绘为该颜色（快速路径，保持形状与原 alpha）
  if (colorsAlmostEqual(colorBlack, colorWhite) && amount >= 0.999) {
    this.applyUniformTint(colorBlack, 1);
    return;
  }

  // 其余情况逐像素精确重映射：out_c = (W_c - B_c) * S_c + B_c，再按 amount 与原图混合
  if (!this.applyPerPixelTint(colorBlack, colorWhite, amount)) {
    // 像素读回失败时退化为按白色映射色整体重绘，保证不崩溃
    this.applyUniformTint(colorWhite, amount);
  }
};

// 整体重绘为指定颜色（source-in 仅在原有内容区域着色，保持形状与 alpha）
CVTintEffect.prototype.applyUniformTint = function (color, amount) {
  let r = Math.round(color[0] * 255);
  let g = Math.round(color[1] * 255);
  let b = Math.round(color[2] * 255);
  let a = (color[3] !== undefined ? color[3] : 1) * amount;
  if (a <= 0) {
    return;
  }
  this.canvasContext.globalCompositeOperation = 'source-in';
  this.canvasContext.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  this.canvasContext.fillRect(-100000, -100000, 200000, 200000);
  this.canvasContext.globalCompositeOperation = 'source-over';
};

// 逐像素线性重映射，alpha 保持不变
CVTintEffect.prototype.applyPerPixelTint = function (colorBlack, colorWhite, amount) {
  let rect = this._resolveProcessRect();
  if (!rect) {
    return false;
  }
  if (rect.w <= 0 || rect.h <= 0) {
    return true;
  }

  let paramSig = this._paramSignature(colorBlack, colorWhite, amount);

  // 效果参数、图层内容、变换均未变化时，直接写回上一帧的着色结果，
  // 跳过 getImageData 读回 + JS 逐像素循环（对应 SVG 版 _mdf 脏标记优化）。
  if (this._canReuseCache(rect, paramSig)) {
    try {
      this.canvasContext.putImageData(this._cachedImageData, rect.x, rect.y);
      return true;
    } catch (e) {
      this._cachedImageData = null;
    }
  }

  return this._processPixels(rect, paramSig, colorBlack, colorWhite, amount);
};

// getImageData 读回 → 逐像素线性重映射 → putImageData 写回 → 缓存结果
CVTintEffect.prototype._processPixels = function (rect, paramSig, colorBlack, colorWhite, amount) {
  let imageData;
  try {
    imageData = this.canvasContext.getImageData(rect.x, rect.y, rect.w, rect.h);
  } catch (err) {
    return false;
  }
  if (!imageData || !imageData.data) {
    return false;
  }
  let data = imageData.data;
  let bR = colorBlack[0];
  let bG = colorBlack[1];
  let bB = colorBlack[2];
  let wR = colorWhite[0];
  let wG = colorWhite[1];
  let wB = colorWhite[2];
  // S_c 为 0-255，W/B 为 0-1：out_c = (W_c - B_c) * s + B_c * 255
  // final_c = (1-amount) * s + amount * out_c
  let keep = 1 - amount;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) {
      continue;
    }
    let sr = data[i];
    let sg = data[i + 1];
    let sb = data[i + 2];
    let lum = (sr + sg + sb) / 3; // 与 SVG linearFilter 的 0.3333 权重一致
    let outR = (wR - bR) * lum + bR * 255;
    let outG = (wG - bG) * lum + bG * 255;
    let outB = (wB - bB) * lum + bB * 255;
    data[i] = keep * sr + amount * outR;
    data[i + 1] = keep * sg + amount * outG;
    data[i + 2] = keep * sb + amount * outB;

  }
  try {
    this.canvasContext.putImageData(imageData, rect.x, rect.y);
  } catch (err) {
    return false;
  }

  this._cachedImageData = imageData;
  this._cachedRect = rect;
  this._cachedParamSig = paramSig;
  return true;
};

// 计算设备空间处理区域：优先用图层内容 bbox（限域 getImageData/putImageData），
// 无 bbox 时回退到整画布视口。bbox 经 finalTransform.mat（局部→合成）和
// transformCanvas（合成→设备）两级变换后取 AABB，再 clamp 到视口。
CVTintEffect.prototype._resolveProcessRect = function () {
  let tc = this.elem.transformCanvas;
  if (!tc) {
    return null;
  }
  let vpX = Math.floor(tc.tx);
  let vpY = Math.floor(tc.ty);
  let vpW = Math.floor(tc.w * tc.sx);
  let vpH = Math.floor(tc.h * tc.sy);

  let bbox = null;
  if (typeof this.elem.getContentClipRect === 'function') {
    bbox = this.elem.getContentClipRect();
  }
  if (!bbox) {
    return { x: vpX, y: vpY, w: vpW, h: vpH };
  }

  let pad = this._getStrokePadding();
  let padded = {
    x: bbox.x - pad, y: bbox.y - pad,
    w: bbox.w + pad * 2, h: bbox.h + pad * 2,
  };
  return this._bboxToDeviceRect(padded, tc, vpX, vpY, vpW, vpH);
};

// 将图层本地空间 bbox 四角经 finalTransform.mat + transformCanvas 变换到
// 设备空间，取 AABB 后 clamp 到视口范围
CVTintEffect.prototype._bboxToDeviceRect = function (bbox, tc, vpX, vpY, vpW, vpH) {
  let mat = this.elem.finalTransform && this.elem.finalTransform.mat;
  let corners = [
    [bbox.x, bbox.y], [bbox.x + bbox.w, bbox.y],
    [bbox.x, bbox.y + bbox.h], [bbox.x + bbox.w, bbox.y + bbox.h],
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let sx = tc.sx;
  let sy = tc.sy;
  let tx = tc.tx;
  let ty = tc.ty;
  let i;
  for (i = 0; i < 4; i += 1) {
    let cx = corners[i][0];
    let cy = corners[i][1];
    if (mat && typeof mat.applyToPointArray === 'function') {
      let p = mat.applyToPointArray(cx, cy, 0);
      cx = p[0];
      cy = p[1];
    }
    let dx = cx * sx + tx;
    let dy = cy * sy + ty;
    if (dx < minX) {
      minX = dx;
    }
    if (dy < minY) {
      minY = dy;
    }
    if (dx > maxX) {
      maxX = dx;
    }
    if (dy > maxY) {
      maxY = dy;
    }
  }
  return this._clampToDeviceRect(
    Math.floor(minX), Math.floor(minY),
    Math.ceil(maxX), Math.ceil(maxY), vpX, vpY, vpW, vpH);
};

// 将 AABB 像素对齐后 clamp 到视口范围，越界时回退到整视口
CVTintEffect.prototype._clampToDeviceRect = function (minX, minY, maxX, maxY, vpX, vpY, vpW, vpH) {
  let rx = minX;
  let ry = minY;
  let rw = maxX - rx;
  let rh = maxY - ry;
  let clampX = Math.max(rx, vpX);
  let clampY = Math.max(ry, vpY);
  let clampEndX = Math.min(rx + rw, vpX + vpW);
  let clampEndY = Math.min(ry + rh, vpY + vpH);
  rx = clampX;
  ry = clampY;
  rw = clampEndX - clampX;
  rh = clampEndY - clampY;
  if (rw <= 0 || rh <= 0) {
    return { x: vpX, y: vpY, w: vpW, h: vpH };
  }
  return { x: rx, y: ry, w: rw, h: rh };
};

// 估算描边外扩量（图层本地空间）：路径顶点 bbox 不含描边，
// 按最大描边宽度的一半 + 抗锯齿余量外扩，避免描边边缘未被着色。
CVTintEffect.prototype._getStrokePadding = function () {
  let elem = this.elem;
  if (!elem || !elem.stylesList) {
    return 4;
  }
  let maxW = 0;
  let styles = elem.stylesList;
  let i;
  let len = styles.length;
  for (i = 0; i < len; i += 1) {
    let s = styles[i];
    if (!s || s.closed) {
      continue;
    }
    let w = 0;
    if (s.wi !== undefined) {
      w = s.wi;
    } else if (s.data && typeof s.data.w === 'number') {
      w = s.data.w;
    }
    if (w > maxW) {
      maxW = w;
    }
  }
  return Math.max(maxW / 2 + 2, 4);
};

// 效果参数签名：用于快速判断参数是否变化
CVTintEffect.prototype._paramSignature = function (colorBlack, colorWhite, amount) {
  return colorBlack[0] + ',' + colorBlack[1] + ',' + colorBlack[2] + ',' +
    (colorBlack[3] !== undefined ? colorBlack[3] : 1) + '|' +
    colorWhite[0] + ',' + colorWhite[1] + ',' + colorWhite[2] + ',' +
    (colorWhite[3] !== undefined ? colorWhite[3] : 1) + '|' + amount;
};

// 判断是否可复用上一帧着色结果：设备空间区域一致、效果参数一致，
// 且效果参数/图层内容/父级变换在本帧均无变化（clearCanvas 模式下内容虽重绘，
// 但像素完全一致，故着色结果相同，可直接 putImageData 写回）。
CVTintEffect.prototype._canReuseCache = function (rect, paramSig) {
  if (!this._cachedImageData || !this._cachedRect || !this._cachedParamSig) {
    return false;
  }
  if (this._cachedImageData.width !== rect.w || this._cachedImageData.height !== rect.h) {
    return false;
  }
  if (this._cachedRect.x !== rect.x || this._cachedRect.y !== rect.y ||
    this._cachedRect.w !== rect.w || this._cachedRect.h !== rect.h) {
    return false;
  }
  if (this._cachedParamSig !== paramSig) {
    return false;
  }
  if (this.filterManager._mdf) {
    return false;
  }
  let elem = this.elem;
  if (!elem || elem._isFirstFrame || elem._mdf) {
    return false;
  }
  if (elem.finalTransform && elem.finalTransform._matMdf) {
    return false;
  }
  return true;
};

// RGB 三通道容差内视为同色（lottie 颜色为浮点）
function colorsAlmostEqual(c1, c2) {
  if (!c1 || !c2) {
    return false;
  }
  let eps = 1 / 255;
  return Math.abs(c1[0] - c2[0]) < eps &&
    Math.abs(c1[1] - c2[1]) < eps &&
    Math.abs(c1[2] - c2[2]) < eps;
}

export default CVTintEffect;
