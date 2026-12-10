function CVBasePixelEffect(filterManager, elem) {
  this.filterManager = filterManager;
  this.canvasContext = elem.canvasContext;
  this.elem = elem;
  this._cachedImageData = null;
  this._cachedRect = null;
  this._cachedParamSig = '';
}

// 逐像素后置效果的公共基类：负责计算设备空间处理区域、 getImageData 读回、
// 调用子类提供的 perPixelFn 修改像素、 putImageData 写回，并按效果参数/区域/图层脏标记缓存结果。
// 逻辑对标 CVTintEffect，供 Tritone/ProLevels/Tint 复用，避免重复实现。

// getImageData → perPixelFn(data) → putImageData → 缓存。
// perPixelFn 接收 Uint8ClampedArray（RGBA），就地修改；返回值表示是否成功写出。
CVBasePixelEffect.prototype._applyPerPixel = function (paramSig, perPixelFn) {
  let rect = this._resolveProcessRect();
  if (!rect) {
    return false;
  }
  if (rect.w <= 0 || rect.h <= 0) {
    return true;
  }
  if (this._canReuseCache(rect, paramSig)) {
    try {
      this.canvasContext.putImageData(this._cachedImageData, rect.x, rect.y);
      return true;
    } catch (e) {
      this._cachedImageData = null;
    }
  }
  let imageData;
  try {
    imageData = this.canvasContext.getImageData(rect.x, rect.y, rect.w, rect.h);
  } catch (err) {
    return false;
  }
  if (!imageData || !imageData.data) {
    return false;
  }
  perPixelFn(imageData.data);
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
CVBasePixelEffect.prototype._resolveProcessRect = function () {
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
CVBasePixelEffect.prototype._bboxToDeviceRect = function (bbox, tc, vpX, vpY, vpW, vpH) {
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
CVBasePixelEffect.prototype._clampToDeviceRect = function (minX, minY, maxX, maxY, vpX, vpY, vpW, vpH) {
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
// 按最大描边宽度的一半 + 抗锯齿余量外扩，避免描边边缘未被处理。
CVBasePixelEffect.prototype._getStrokePadding = function () {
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

// 判断是否可复用上一帧处理结果：设备空间区域一致、效果参数一致，
// 且效果参数/图层内容/父级变换在本帧均无变化（clearCanvas 模式下内容虽重绘，
// 但像素完全一致，故处理结果相同，可直接 putImageData 写回）。
CVBasePixelEffect.prototype._canReuseCache = function (rect, paramSig) {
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

export default CVBasePixelEffect;
