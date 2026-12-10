import {
  extendPrototype,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/functionExtensions';
import CVBasePixelEffect from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/canvasElements/effects/CVBasePixelEffect';

// ProLevels 效果（ty:24）：按通道进行色阶调整（input black/white、gamma、output black/white）。
// 先对各通道(R/G/B/A)单独查表，再对 RGB 复合通道查表。对标 SVG 版 feComponentTransfer(table)，
// 用 256 项 LUT 代替逐像素计算。仅对非默认参数的通道生成 LUT（与 SVG 仅创建对应 feFunc 一致）。
function CVProLevelsEffect(filterManager, elem) {
  CVBasePixelEffect.call(this, filterManager, elem);
}

extendPrototype([CVBasePixelEffect], CVProLevelsEffect);

// 参数索引（与 SVG SVGProLevelsFilter 完全一致）：
// RGB 复合: [3]inBlack [4]inWhite [5]gamma [6]outBlack [7]outWhite
// Red: [10-14]  Green: [17-21]  Blue: [24-28]  Alpha: [31-35]
CVProLevelsEffect.prototype.applyAfterContent = function () {
  let e = this.filterManager.effectElements;
  if (!e) {
    return;
  }
  let luts = buildProLevelsLUTs(e);
  if (!luts) {
    return;
  }
  let paramSig = buildProLevelsSig(e, luts);
  // 有 alpha 调整时不跳过透明像素（alpha 可能变化），否则跳过透明像素以提速
  let skipTransparent = !luts.a;
  this._applyPerPixel(paramSig, function (data) {
    applyProLevelsPixels(data, luts, skipTransparent);
  });
};

// 判断某通道是否非默认（任一参数动画或偏离默认值 inBlack=0,inWhite=1,gamma=1,outBlack=0,outWhite=1）。
// 与 SVG SVGProLevelsFilter 中创建 feFunc 的条件一致。
function channelNonDefault(e, base) {
  return e[base].p.k || e[base].p.v !== 0 ||
    e[base + 1].p.k || e[base + 1].p.v !== 1 ||
    e[base + 2].p.k || e[base + 2].p.v !== 1 ||
    e[base + 3].p.k || e[base + 3].p.v !== 0 ||
    e[base + 4].p.k || e[base + 4].p.v !== 1;
}

// 为所有非默认通道构建 LUT 并返回集合；全部默认时返回 null。
function buildProLevelsLUTs(e) {
  let hasRGB = channelNonDefault(e, 3);
  let hasR = channelNonDefault(e, 10);
  let hasG = channelNonDefault(e, 17);
  let hasB = channelNonDefault(e, 24);
  let hasA = channelNonDefault(e, 31);
  if (!hasRGB && !hasR && !hasG && !hasB && !hasA) {
    return null;
  }
  return {
    rgb: hasRGB ? buildLUT(e[3].p.v, e[4].p.v, e[5].p.v, e[6].p.v, e[7].p.v) : null,
    r: hasR ? buildLUT(e[10].p.v, e[11].p.v, e[12].p.v, e[13].p.v, e[14].p.v) : null,
    g: hasG ? buildLUT(e[17].p.v, e[18].p.v, e[19].p.v, e[20].p.v, e[21].p.v) : null,
    b: hasB ? buildLUT(e[24].p.v, e[25].p.v, e[26].p.v, e[27].p.v, e[28].p.v) : null,
    a: hasA ? buildLUT(e[31].p.v, e[32].p.v, e[33].p.v, e[34].p.v, e[35].p.v) : null,
  };
}

// 构建效果参数签名字符串，供 _applyPerPixel 缓存复用判断
function buildProLevelsSig(e, luts) {
  let sig = 'pro';
  sig += '|RGB' + (luts.rgb ? channelSig(e, 3) : '');
  sig += '|R' + (luts.r ? channelSig(e, 10) : '');
  sig += '|G' + (luts.g ? channelSig(e, 17) : '');
  sig += '|B' + (luts.b ? channelSig(e, 24) : '');
  sig += '|A' + (luts.a ? channelSig(e, 31) : '');
  return sig;
}

// 逐像素查表：先各通道单独 LUT，再 RGB 复合 LUT 合成
function applyProLevelsPixels(data, luts, skipTransparent) {
  let lutR = luts.r;
  let lutG = luts.g;
  let lutB = luts.b;
  let lutA = luts.a;
  let lutRGB = luts.rgb;
  let i;
  let len = data.length;
  for (i = 0; i < len; i += 4) {
    if (skipTransparent && data[i + 3] === 0) {
      continue;
    }
    let r = lutR ? lutR[data[i]] : data[i];
    let g = lutG ? lutG[data[i + 1]] : data[i + 1];
    let b = lutB ? lutB[data[i + 2]] : data[i + 2];
    let a = lutA ? lutA[data[i + 3]] : data[i + 3];
    if (lutRGB) {
      r = lutRGB[r];
      g = lutRGB[g];
      b = lutRGB[b];
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
}

// 构建 256 项 LUT（输入 0-255 → 输出 0-255）。对标 SVG getTableValue，输出乘 255。
function buildLUT(inBlack, inWhite, gamma, outBlack, outWhite) {
  let lut = new Uint8ClampedArray(256);
  let min = Math.min(inBlack, inWhite);
  let max = Math.max(inBlack, inWhite);
  let inDelta = inWhite - inBlack;
  let outDelta = outWhite - outBlack;
  let i;
  for (i = 0; i < 256; i += 1) {
    let perc = i / 255;
    let out;
    if (perc <= min) {
      out = inDelta < 0 ? outWhite : outBlack;
    } else if (perc >= max) {
      out = inDelta < 0 ? outBlack : outWhite;
    } else {
      out = outBlack + outDelta * Math.pow((perc - inBlack) / inDelta, 1 / gamma);
    }
    lut[i] = out * 255;
  }
  return lut;
}

function channelSig(e, base) {
  return e[base].p.v + ',' + e[base + 1].p.v + ',' + e[base + 2].p.v + ',' + e[base + 3].p.v + ',' + e[base + 4].p.v;
}

export default CVProLevelsEffect;
