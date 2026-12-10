function CVStrokeEffect(filterManager, elem) {
  this.filterManager = filterManager;
  this.elem = elem;
  this.canvasContext = elem.canvasContext;
}

// Stroke 效果（ty:22）：沿图层的遮罩路径用画笔描边绘制。
// 对标 SVGStrokeEffect 的语义：颜色、画笔大小(×2)、不透明度、由 Start·End·Spacing
// 计算的 dasharray 与 round linecap，以及 Paint Style 对遮罩的影响。
// Canvas 渲染模式没有 SVG 的 DOM 路径，故直接用 CanvasRenderingContext2D 的描边
// 能力沿 maskManager.viewData 中的路径绘制。描边发生在 applyBeforeContent 阶段
// （此时 renderer 已应用图层 finalTransform 与 opacity），描边即图层内容。
CVStrokeEffect.prototype.applyBeforeContent = function () {
  let params = this._resolveStrokeParams();
  if (!params) {
    return;
  }
  let range = this._resolveMaskRange(params.maskManager);
  this._strokeMasks(params, range);
};

// 解析效果参数并做前置校验，任一不满足返回 null。
// 参数索引与 SVGStrokeEffect 一一对应。
CVStrokeEffect.prototype._resolveStrokeParams = function () {
  let fm = this.filterManager;
  if (!fm || !fm.effectElements) {
    return null;
  }
  let maskManager = this.elem.maskManager;
  if (!maskManager || !maskManager.viewData || !maskManager.viewData.length) {
    return null;
  }
  let ee = fm.effectElements;
  let color = ee[3] ? ee[3].p.v : null;
  let brushSize = ee[4] ? ee[4].p.v : 0;
  let opacity = ee[6] ? ee[6].p.v : 1;
  if (!color || brushSize <= 0 || opacity <= 0) {
    return null;
  }
  let alpha = (color[3] !== undefined ? color[3] : 1) * opacity;
  if (alpha <= 0) {
    return null;
  }
  return {
    maskManager: maskManager,
    color: color,
    brushSize: brushSize,
    start: ee[7] ? ee[7].p.v : 0,
    end: ee[8] ? ee[8].p.v : 100,
    spacing: ee[9] ? ee[9].p.v : 0,
    alpha: alpha,
  };
};

// 确定要描边的遮罩索引范围：All Masks=1 时全部，否则取 Path(1-based)-1
CVStrokeEffect.prototype._resolveMaskRange = function (maskManager) {
  let ee = this.filterManager.effectElements;
  let allMasksProp = ee[1];
  let pathIndexProp = ee[0];
  let count = maskManager.viewData.length;
  let startIdx;
  let endIdx;
  if (allMasksProp && allMasksProp.p.v === 1) {
    startIdx = 0;
    endIdx = count;
  } else {
    startIdx = (pathIndexProp ? pathIndexProp.p.v : 1) - 1;
    endIdx = startIdx + 1;
  }
  if (startIdx < 0) {
    startIdx = 0;
  }
  if (endIdx > count) {
    endIdx = count;
  }
  return { startIdx: startIdx, endIdx: endIdx };
};

// 沿各遮罩路径描边绘制
CVStrokeEffect.prototype._strokeMasks = function (params, range) {
  let ctx = this.canvasContext;
  let r = Math.round(params.color[0] * 255);
  let g = Math.round(params.color[1] * 255);
  let b = Math.round(params.color[2] * 255);
  // round linecap/linejoin 与 SVG groupPath 的 stroke-linecap='round' 一致；
  // lineDashOffset=1 与 SVG initialize() 中 stroke-dashoffset=1 一致
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 4;
  ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + params.alpha + ')';
  ctx.lineWidth = params.brushSize * 2;
  ctx.lineDashOffset = 1;
  // gap = brushSize*2*spacing*0.01；segment = 1 + gap
  let gap = params.brushSize * 2 * params.spacing * 0.01;
  let useTrim = params.start !== 0 || params.end !== 100;
  let s = Math.min(params.start, params.end) * 0.01;
  let e = Math.max(params.start, params.end) * 0.01;
  let i;
  for (i = range.startIdx; i < range.endIdx; i += 1) {
    let shapeProp = params.maskManager.viewData[i];
    if (!shapeProp || !shapeProp.v || !shapeProp.v.v || shapeProp.v._length === 0) {
      continue;
    }
    let pathData = shapeProp.v;
    ctx.beginPath();
    this._buildPath(ctx, pathData);
    this._applyTrimDash(ctx, pathData, useTrim, s, e, gap);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.restore();
};

// dasharray：与 SVGStrokeEffect.renderFrame 完全对齐
CVStrokeEffect.prototype._applyTrimDash = function (ctx, pathData, useTrim, s, e, gap) {
  if (!useTrim) {
    ctx.setLineDash([1, gap]);
    return;
  }
  let len = this._pathLength(pathData);
  ctx.setLineDash(this._buildTrimDash(len, s, e, gap));
};

// 沿 mask 路径顶点构造 canvas 子路径（贝塞尔），与 CVMaskElement._buildMaskPath
// 等价，但尊重 pathData.c 决定是否闭合（与 SVG drawPath 的闭合条件一致）
CVStrokeEffect.prototype._buildPath = function (ctx, pathData) {
  let v = pathData.v;
  let o = pathData.o;
  let it = pathData.i;
  let len = pathData._length;
  if (!len) {
    return;
  }
  ctx.moveTo(v[0][0], v[0][1]);
  let j;
  for (j = 1; j < len; j += 1) {
    ctx.bezierCurveTo(
      o[j - 1][0], o[j - 1][1],
      it[j][0], it[j][1],
      v[j][0], v[j][1]
    );
  }
  if (pathData.c && len > 1) {
    ctx.bezierCurveTo(
      o[len - 1][0], o[len - 1][1],
      it[0][0], it[0][1],
      v[0][0], v[0][1]
    );
    ctx.closePath();
  }
};

// 路径近似总长，用于 Start·End 裁剪的 dasharray 构造。
// Canvas Path2D 不提供 getTotalLength，按贝塞尔段采样累加弦长近似。
// 闭合路径含 len 段（末段回到 v[0]），开放路径含 len-1 段。
CVStrokeEffect.prototype._pathLength = function (pathData) {
  let v = pathData.v;
  let o = pathData.o;
  let it = pathData.i;
  let len = pathData._length;
  if (!len) {
    return 0;
  }
  let total = 0;
  let upper = pathData.c ? len : len - 1;
  let j;
  for (j = 0; j < upper; j += 1) {
    let p0 = v[j];
    let p1 = o[j];
    let p2 = it[(j + 1) % len];
    let p3 = v[(j + 1) % len];
    total += this._bezierLength(p0, p1, p2, p3);
  }
  return total;
};

// 立方贝塞尔近似长度：分段累加弦长（20 段足够近似）
CVStrokeEffect.prototype._bezierLength = function (p0, p1, p2, p3) {
  let steps = 20;
  let len = 0;
  let px = p0[0];
  let py = p0[1];
  let s;
  for (s = 1; s <= steps; s += 1) {
    let t = s / steps;
    let mt = 1 - t;
    let x = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
    let y = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
    len += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
    px = x;
    py = y;
  }
  return len;
};

// 构造与 SVGStrokeEffect 完全一致的裁剪 dasharray：
// '0 0 0 len*s (1 gap)*units 0 len*10 0 0' → [0,0,0,len*s,(1,gap)...,0,len*10,0,0]
CVStrokeEffect.prototype._buildTrimDash = function (len, s, e, gap) {
  let dash = [0, 0, 0, len * s];
  let lineLength = len * (e - s);
  let segment = 1 + gap;
  let units = Math.floor(lineLength / segment);
  let j;
  for (j = 0; j < units; j += 1) {
    dash.push(1);
    dash.push(gap);
  }
  dash.push(0);
  dash.push(len * 10);
  dash.push(0);
  dash.push(0);
  return dash;
};

// Paint Style 1 (On Transparent) / 2 (Reveal Original Image) 下，描边即图层全部内容，
// 遮罩不应再裁剪描边——对标 SVGStrokeEffect.initialize 中
// layerElement.removeAttribute('mask')。Paint Style 3 在 canvas 上不完整支持，
// 退化为常规描边（不绕过遮罩）。
CVStrokeEffect.prototype.getBypassMasks = function () {
  let ps = this.filterManager && this.filterManager.effectElements[10];
  let style = ps && ps.p ? ps.p.v : 1;
  return style === 1 || style === 2;
};

export default CVStrokeEffect;
