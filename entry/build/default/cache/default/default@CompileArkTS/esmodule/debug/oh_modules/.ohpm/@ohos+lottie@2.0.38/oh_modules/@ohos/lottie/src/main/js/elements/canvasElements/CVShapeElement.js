import {
  degToRads,
  bmFloor,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/common';

import {
  extendPrototype,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/functionExtensions';
import PropertyFactory from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/PropertyFactory';
import RenderableElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/RenderableElement';
import BaseElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/BaseElement';
import TransformElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/TransformElement';
import HierarchyElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/HierarchyElement';
import FrameElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/FrameElement';
import RenderableDOMElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/RenderableDOMElement';
import ShapeTransformManager from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/shapes/ShapeTransformManager';
import CVBaseElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/canvasElements/CVBaseElement';
import IShapeElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/ShapeElement';
import GradientProperty from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/shapes/GradientProperty';
import DashProperty from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/shapes/DashProperty';
import TransformPropertyFactory from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/TransformProperty';
import CVShapeData from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/helpers/shapes/CVShapeData';
import { ShapeModifiers } from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/shapes/ShapeModifiers';
import {
  lineCapEnum,
  lineJoinEnum,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/shapeEnums';
import { LogUtil } from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/LogUtil';

function CVShapeElement(data, globalData, comp) {
  this.shapes = [];
  this.shapesData = data.shapes;
  this.stylesList = [];
  this.itemsData = [];
  this.prevViewData = [];
  this.shapeModifiers = [];
  this.processedElements = new Map();
  this.transformsManager = new ShapeTransformManager();
  this.initElement(data, globalData, comp);
}

extendPrototype([BaseElement, TransformElement, CVBaseElement, IShapeElement, HierarchyElement, FrameElement, RenderableElement], CVShapeElement);

CVShapeElement.prototype.initElement = RenderableDOMElement.prototype.initElement;

CVShapeElement.prototype.transformHelper = { opacity: 1, _opMdf: false };

CVShapeElement.prototype.dashResetter = [];

CVShapeElement.prototype.createContent = function () {
  this.searchShapes(this.shapesData, this.itemsData, this.prevViewData, true, []);
};

// 计算图层内容在「图层本地空间」的紧凑 bbox，供 Drop Shadow 的 ctx.clip 裁剪使用。
// 遍历 itemsData，对每个 shape 用其 styledShape.preTransforms.finalTransform
// （drawLayer 实际用于绘制的组级变换，已累积祖先组变换）把路径顶点变换到图层本地空间，
// 取所有顶点 min/max。注意不能用 styledShape.transforms（创建时机为空、是单位阵）。
CVShapeElement.prototype.getContentClipRect = function () {
  let bbox = this._collectContentBBox(this.itemsData);
  if (!bbox) {
    return null;
  }
  return { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h };
};

CVShapeElement.prototype._collectContentBBox = function (itemsData) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;
  let i;
  let len = itemsData.length;
  for (i = 0; i < len; i += 1) {
    let it = itemsData[i];
    if (!it) {
      continue;
    }
    let sub = null;
    if (it.styledShapes && it.sh && it.sh.v && it.sh.v.v) {
      sub = this._collectShapeBBox(it);
    } else if (it.it) {
      sub = this._collectContentBBox(it.it);
    }
    if (sub) {
      minX = Math.min(minX, sub.x);
      minY = Math.min(minY, sub.y);
      maxX = Math.max(maxX, sub.x + sub.w);
      maxY = Math.max(maxY, sub.y + sub.h);
      found = true;
    }
  }
  if (!found) {
    return null;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
};

CVShapeElement.prototype._collectShapeBBox = function (it) {
  let shape = it.sh.v;
  let vLen = shape._length || 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let j;
  let jLen = it.styledShapes.length;
  for (j = 0; j < jLen; j += 1) {
    let pt = it.styledShapes[j].preTransforms;
    let m = (pt && pt.finalTransform) ? pt.finalTransform : null;
    let k;
    for (k = 0; k < vLen; k += 1) {
      let v = shape.v[k];
      if (!v) {
        continue;
      }
      let p = m ? m.applyToPointArray(v[0], v[1], 0) : [v[0], v[1]];
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
  }
  if (minX === Infinity) {
    return null;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
};

CVShapeElement.prototype.createStyleElement = function (data, transforms) {
  let styleElem = {
    data: data,
    type: data.ty,
    preTransforms: this.transformsManager.addTransformSequence(transforms),
    transforms: [],
    elements: [],
    closed: data.hd === true,
  };
  let elementData = {};
  if (data.ty === 'fl' || data.ty === 'st') {
    elementData.c = PropertyFactory.getProp(this, data.c || { k: [0, 0, 0, 1] }, 1, 255, this);
    if (!elementData.c.k) {
      styleElem.co = 'rgb(' + bmFloor(elementData.c.v[0]) + ',' + bmFloor(elementData.c.v[1]) + ',' + bmFloor(elementData.c.v[2]) + ')';
    }
  } else if (data.ty === 'gf' || data.ty === 'gs') {
    elementData.s = PropertyFactory.getProp(this, data.s || { k: [0, 0] }, 1, null, this);
    elementData.e = PropertyFactory.getProp(this, data.e || { k: [0, 0] }, 1, null, this);
    elementData.h = PropertyFactory.getProp(this, data.h || { k: 0 }, 0, 0.01, this);
    elementData.a = PropertyFactory.getProp(this, data.a || { k: 0 }, 0, degToRads, this);
    elementData.g = new GradientProperty(this, data.g, this);
  }
  elementData.o = PropertyFactory.getProp(this, data.o || { k: 100 }, 0, 0.01, this);
  if (data.ty === 'st' || data.ty === 'gs') {
    styleElem.lc = lineCapEnum[data.lc || 2];
    styleElem.lj = lineJoinEnum[data.lj || 2];
    if (data.lj == 1) { // eslint-disable-line eqeqeq
      styleElem.ml = data.ml;
    }
    elementData.w = PropertyFactory.getProp(this, data.w || { k: 0 }, 0, null, this);
    if (!elementData.w.k) {
      styleElem.wi = elementData.w.v;
    }
    if (data.d) {
      let d = new DashProperty(this, data.d, 'canvas', this);
      elementData.d = d;
      if (!elementData.d.k) {
        styleElem.da = elementData.d.dashArray;
        styleElem.do = elementData.d.dashoffset[0];
      }
    }
  } else {
    styleElem.r = data.r === 2 ? 'evenodd' : 'nonzero';
  }
  this.stylesList.push(styleElem);
  elementData.style = styleElem;
  return elementData;
};

CVShapeElement.prototype.createGroupElement = function () {
  let elementData = {
    it: [],
    prevViewData: [],
  };
  return elementData;
};

CVShapeElement.prototype.createTransformElement = function (data) {
  let elementData = {
    transform: {
      opacity: 1,
      _opMdf: false,
      key: this.transformsManager.getNewKey(),
      op: PropertyFactory.getProp(this, data.o || { k: 100 }, 0, 0.01, this),
      mProps: TransformPropertyFactory.getTransformProperty(this, data, this),
    },
  };
  return elementData;
};

CVShapeElement.prototype.createShapeElement = function (data) {
  let elementData = new CVShapeData(this, data, this.stylesList, this.transformsManager);

  this.shapes.push(elementData);
  this.addShapeToModifiers(elementData);
  return elementData;
};

CVShapeElement.prototype.reloadShapes = function () {
  this._isFirstFrame = true;
  let i;
  let len = this.itemsData.length;
  for (i = 0; i < len; i += 1) {
    this.prevViewData[i] = this.itemsData[i];
  }
  this.stylesList.length = 0;
  this.searchShapes(this.shapesData, this.itemsData, this.prevViewData, true, []);
  len = this.dynamicProperties.length;
  for (i = 0; i < len; i += 1) {
    this.dynamicProperties[i].getValue();
  }
  this.renderModifiers();
  this.transformsManager.processSequences(this._isFirstFrame);
};

CVShapeElement.prototype.addTransformToStyleList = function (transform) {
  let i;
  let len = this.stylesList.length;
  for (i = 0; i < len; i += 1) {
    if (!this.stylesList[i].closed) {
      this.stylesList[i].transforms.push(transform);
    }
  }
};

CVShapeElement.prototype.removeTransformFromStyleList = function () {
  let i;
  let len = this.stylesList.length;
  for (i = 0; i < len; i += 1) {
    if (!this.stylesList[i].closed) {
      this.stylesList[i].transforms.pop();
    }
  }
};

CVShapeElement.prototype.closeStyles = function (styles) {
  let i;
  let len = styles.length;
  for (i = 0; i < len; i += 1) {
    styles[i].closed = true;
  }
};

CVShapeElement.prototype.searchShapes = function (arr, itemsData, prevViewData, shouldRender, transforms) {
  let i;
  let len = arr.length - 1;
  let j;
  let jLen;
  let ownStyles = [];
  let ownModifiers = [];
  let processedPos;
  let modifier;
  let currentTransform;
  let ownTransforms = [].concat(transforms);
  for (i = len; i >= 0; i -= 1) {
    processedPos = this.searchProcessedElement(arr[i]);
    if (!processedPos) {
      arr[i]._shouldRender = shouldRender;
    } else {
      itemsData[i] = prevViewData[processedPos - 1];
    }
    if (arr[i].ty === 'fl' || arr[i].ty === 'st' || arr[i].ty === 'gf' || arr[i].ty === 'gs') {
      if (!processedPos) {
        itemsData[i] = this.createStyleElement(arr[i], ownTransforms);
      } else {
        itemsData[i].style.closed = false;
        this.stylesList.push(itemsData[i].style);
        arr[i]._shouldRender = shouldRender;
      }

      ownStyles.push(itemsData[i].style);
    } else if (arr[i].ty === 'gr') {
      if (!processedPos) {
        itemsData[i] = this.createGroupElement(arr[i]);
      } else {
        jLen = itemsData[i].it.length;
        for (j = 0; j < jLen; j += 1) {
          itemsData[i].prevViewData[j] = itemsData[i].it[j];
        }
      }
      this.searchShapes(arr[i].it, itemsData[i].it, itemsData[i].prevViewData, shouldRender, ownTransforms);
    } else if (arr[i].ty === 'tr') {
      if (!processedPos) {
        currentTransform = this.createTransformElement(arr[i]);
        itemsData[i] = currentTransform;
      }
      ownTransforms.push(itemsData[i]);
      this.addTransformToStyleList(itemsData[i]);
    } else if (arr[i].ty === 'sh' || arr[i].ty === 'rc' || arr[i].ty === 'el' || arr[i].ty === 'sr') {
      if (!processedPos) {
        itemsData[i] = this.createShapeElement(arr[i]);
      }
    } else if (arr[i].ty === 'tm' || arr[i].ty === 'rd' || arr[i].ty === 'pb' || arr[i].ty === 'zz' || arr[i].ty === 'op') {
      if (!processedPos) {
        modifier = ShapeModifiers.getModifier(arr[i].ty);
        modifier.init(this, arr[i]);
        itemsData[i] = modifier;
        this.shapeModifiers.push(modifier);
      } else {
        modifier = itemsData[i];
        modifier.closed = false;
      }
      ownModifiers.push(modifier);
    } else if (arr[i].ty === 'rp') {
      if (!processedPos) {
        modifier = ShapeModifiers.getModifier(arr[i].ty);
        itemsData[i] = modifier;
        modifier.init(this, arr, i, itemsData);
        this.shapeModifiers.push(modifier);
        shouldRender = false;
      } else {
        modifier = itemsData[i];
        modifier.closed = true;
      }
      ownModifiers.push(modifier);
    }
    this.addProcessedElement(arr[i], i + 1);
  }
  this.removeTransformFromStyleList();
  this.closeStyles(ownStyles);
  len = ownModifiers.length;
  for (i = 0; i < len; i += 1) {
    ownModifiers[i].closed = true;
  }
};

CVShapeElement.prototype.renderInnerContent = function () {
  this.transformHelper.opacity = 1;
  this.transformHelper._opMdf = false;
  this.renderModifiers();
  this.transformsManager.processSequences(this._isFirstFrame);
  this.renderShape(this.transformHelper, this.shapesData, this.itemsData, true);
};

CVShapeElement.prototype.renderShapeTransform = function (parentTransform, groupTransform) {
  if (!groupTransform || !groupTransform.op) return;
  if (parentTransform._opMdf || groupTransform.op._mdf || this._isFirstFrame) {
    groupTransform.opacity = parentTransform.opacity;
    groupTransform.opacity *= groupTransform.op.v;
    groupTransform._opMdf = true;
  }
};

CVShapeElement.prototype.drawLayer = function () {
  let i;
  let len = this.stylesList.length;
  let j;
  let jLen;
  let k;
  let kLen;
  let elems;
  let nodes;
  let renderer = this.globalData.renderer;
  let ctx = this.globalData.canvasContext;
  let type;
  let currentStyle;
  for (i = 0; i < len; i += 1) {
    currentStyle = this.stylesList[i];
    type = currentStyle.type;

    // Skipping style when
    // Stroke width equals 0
    // style should not be rendered (extra unused repeaters)
    // current opacity equals 0
    // global opacity equals 0
    if (!(((type === 'st' || type === 'gs') && currentStyle.wi === 0) || !currentStyle.data._shouldRender || currentStyle.coOp === 0 || this.globalData.currentGlobalAlpha === 0)) {
      renderer.save();
      elems = currentStyle.elements;
      if (type === 'st' || type === 'gs') {
        ctx.strokeStyle = type === 'st' ? currentStyle.co : currentStyle.grd;
        ctx.lineWidth = currentStyle.wi;
        ctx.lineCap = currentStyle.lc;
        ctx.lineJoin = currentStyle.lj;
        ctx.miterLimit = currentStyle.ml || 0;
      } else {
        ctx.fillStyle = type === 'fl' ? currentStyle.co : currentStyle.grd;
      }
      renderer.ctxOpacity(currentStyle.coOp);
      if (type !== 'st' && type !== 'gs') {
        ctx.beginPath();
      }
      if (!currentStyle?.preTransforms?.finalTransform) {
        renderer.restore();
        continue;
      }
      renderer.ctxTransform(currentStyle.preTransforms.finalTransform.props);
      jLen = elems.length;
      for (j = 0; j < jLen; j += 1) {
        if (type === 'st' || type === 'gs') {
          ctx.beginPath();
          if (currentStyle.da) {
            //ctx.setLineDash()无法自动将currentStyle.da拆分为两个参数，导致传入接口参数个数不正确，所以这里需要手动拆分
            //判断currentStyle.da数组长度是否大于等于2，如果是则把数组的值取出来，传给ctx.setLineDash()方法
            if (currentStyle.da.length >= 2) {
              let s1 = currentStyle.da[0];
              let s2 = currentStyle.da[1];
              ctx.setLineDash([s1, s2]);
            } else {
              let s1 = currentStyle.da[0];
              ctx.setLineDash([s1]);
            }
            ctx.lineDashOffset = currentStyle.do;
          }
        }
        nodes = elems[j].trNodes;
        kLen = nodes.length;

        for (k = 0; k < kLen; k += 1) {
          if (nodes[k].t === 'm') {
            ctx.moveTo(nodes[k].p[0], nodes[k].p[1]);
          } else if (nodes[k].t === 'c') {
            ctx.bezierCurveTo(nodes[k].pts[0], nodes[k].pts[1], nodes[k].pts[2], nodes[k].pts[3], nodes[k].pts[4], nodes[k].pts[5]);
          } else {
            ctx.closePath();
          }
        }
        if (type === 'st' || type === 'gs') {
          ctx.stroke();
          if (currentStyle.da) {
            ctx.setLineDash(this.dashResetter);
          }
        }
      }
      if (type !== 'st' && type !== 'gs') {
        ctx.fill(currentStyle.r);
      }
      renderer.restore();
    }
  }
};

CVShapeElement.prototype.applyColorToArray = function (targetArray, colorArray, maxChannels) {
  if (targetArray) {
    const channerlsToProcess = Math.min(maxChannels, targetArray.length);
    for (let i = 0; i < channerlsToProcess; i++) {
      targetArray[i] = colorArray[i] / 255.0;
    }
  }
};

CVShapeElement.prototype.keyframeColor = function (keyframe, color, endColor, number, isKeyframer) {
  if (!keyframe) {
    return;
  }
  if (number >= 1 && number <= 3) {
    const channels = number; // 根据 number 确定需要处理通道

    // 处理 keyframe.s
    if (keyframe.s) {
      this.applyColorToArray(keyframe.s, color, channels);
    }

    // 处理 keyframe.e
    if (keyframe.e) {
      if (isKeyframer) {
        this.applyColorToArray(keyframe.e, endColor, channels);
      } else {
        this.applyColorToArray(keyframe.e, color, channels);
      }
    }
  }
};

CVShapeElement.prototype.changeColors = function (color, frame) {
  if (color.length > 2) { // 修改图层颜色
    [frame[0], frame[1], frame[2]] = color;
  } else if (color.length === 2) {
    [frame[0], frame[1]] = color;
  } else if (color.length === 1) {
    [frame[0]] = color;
  } else {
    LogUtil.info('--lottie_ohos animation changecolor the input color parameter is not in RGB format.');
  }
};

CVShapeElement.prototype.flColor = function (index, data, color, endColor) {
  try {
    let lens = data[index].c.data.k.length;
    let ii;
    let keyframe = data[index].c.data.k[0];
    let frame = data[index].c.v;
    if (!!endColor && endColor.length > 0) {
      for (ii = 0; ii < lens; ii++) { // 修改关键帧颜色
        if (color.length > 2 && endColor.length > 2) {
          this.keyframeColor(keyframe, color, endColor, 3, true);
        } else if (color.length === 2 && endColor.length > 1) {
          this.keyframeColor(keyframe, color, endColor, 2, true);
        } else if (color.length === 1 && endColor.length > 0) {
          this.keyframeColor(keyframe, color, endColor, 1, true);
        } else {
        }
        if (color.length > 2 && endColor.length > 2 && ii > 0) {
          let keyframe1 = data[index].c.data.k[ii];
          this.keyframeColor(keyframe1, color, endColor, 3, true);
        } else if (color.length === 2 && endColor.length > 1 && ii > 0) {
          let keyframe1 = data[index].c.data.k[ii];
          this.keyframeColor(keyframe1, color, endColor, 2, true);
        } else if (color.length === 1 && endColor.length > 0 && ii > 0) {
          let keyframe1 = data[index].c.data.k[ii];
          this.keyframeColor(keyframe1, color, endColor, 1, true);
        } else {
        }
      }
      this.changeColors(endColor, frame);
    } else {
      for (ii = 0; ii < lens; ii++) { // 修改关键帧颜色
        let keyframe2 = data[index].c.data.k[ii];
        if (color.length > 2) {
          this.keyframeColor(keyframe2, color, endColor, 3, false);
        } else if (color.length === 2) {
          this.keyframeColor(keyframe2, color, endColor, 2, false);
        } else if (color.length === 1) {
          this.keyframeColor(keyframe2, color, endColor, 1, false);
        } else {
          LogUtil.info('--lottie_ohos animation changecolor the input color parameter is not in RGB format.');
        }
      }
      this.changeColors(color, frame);
    }
    if (color.length === 4) {
      data[index].o.v = color[3];
    }
  } catch (error) {
    LogUtil.info('--lottie_ohos animation changecolor the input color parameter is not in RGB format.');
  }
};

CVShapeElement.prototype.renderShapeColor = function (color, endColor, items, data) {
  if (!items || items.length === 0) {
    items = this.shapesData;
    data = this.itemsData;
  }
  let i;
  let len = items.length - 1;
  for (i = len; i >= 0; i -= 1) {
    if (items[i].ty === 'fl' || items[i].ty === 'st') {
      this.flColor(i, data, color, endColor);
    } else if (items[i].ty === 'gr') {
      this.renderShapeColor(color, endColor, items[i].it, data[i].it)
    } else if (items[i].ty === 'gf' || items[i].ty === 'gs') {
      try {
        data[i].style.grd = undefined;
        let j;
        let lenss = 3;
        for (j = 0; j < lenss; j += 1) {
          if (color.length >= 3) {
            data[i].g.c[j * 4 + 1] = color[0];
            data[i].g.c[j * 4 + 2] = color[1];
            data[i].g.c[j * 4 + 3] = color[2];
          } else if (color.length === 2) {
            data[i].g.c[j * 4 + 1] = color[0];
            data[i].g.c[j * 4 + 2] = color[1];
          } else if (color.length === 1) {
            data[i].g.c[j * 4 + 1] = color[0];
          }
        }
      } catch (error) {
      }
    }
  }
}

CVShapeElement.prototype.renderShape = function (parentTransform, items, data, isMain) {
  let i;
  let len = items.length - 1;
  let groupTransform;
  groupTransform = parentTransform;
  for (i = len; i >= 0; i -= 1) {
    if (!data[i]) continue;
    if (items[i].ty === 'tr') {
      groupTransform = data[i].transform;
      this.renderShapeTransform(parentTransform, groupTransform);
    } else if (items[i].ty === 'sh' || items[i].ty === 'el' || items[i].ty === 'rc' || items[i].ty === 'sr') {
      this.renderPath(items[i], data[i]);
    } else if (items[i].ty === 'fl') {
      this.renderFill(items[i], data[i], groupTransform);
    } else if (items[i].ty === 'st') {
      this.renderStroke(items[i], data[i], groupTransform);
    } else if (items[i].ty === 'gf' || items[i].ty === 'gs') {
      this.renderGradientFill(items[i], data[i], groupTransform);
    } else if (items[i].ty === 'gr') {
      this.renderShape(groupTransform, items[i].it, data[i].it);
    } else if (items[i].ty === 'tm') {
      //
    }
  }
  if (isMain) {
    if (typeof this.drawLayer === 'function') {
      this.drawLayer();
    } else {
      LogUtil.warn('drawLayer is not a function, current type:', typeof this.drawLayer);
    }
  }
};

CVShapeElement.prototype.buildFillPath = function (ctx) {
  this.transformHelper.opacity = 1;
  this.transformHelper._opMdf = false;
  this.renderModifiers();
  this.transformsManager.processSequences(this._isFirstFrame);
  this.renderShape(this.transformHelper, this.shapesData, this.itemsData, false);
  let renderer = this.globalData.renderer;
  let i;
  let len = this.stylesList.length;
  let currentStyle;
  for (i = 0; i < len; i += 1) {
    currentStyle = this.stylesList[i];
    if (currentStyle.type === 'st' || currentStyle.type === 'gs') {
      continue;
    }
    if (!currentStyle.data._shouldRender || currentStyle.coOp === 0) {
      continue;
    }
    if (!currentStyle.preTransforms || !currentStyle.preTransforms.finalTransform) {
      continue;
    }
    renderer.save();
    renderer.ctxTransform(currentStyle.preTransforms.finalTransform.props);
    ctx.beginPath();
    this._appendStylePath(ctx, currentStyle.elements);
    ctx.clip(currentStyle.r);
    renderer.restore();
  }
};

// 将某样式的所有元素路径顶点追加到 ctx 当前路径上（供 buildFillPath 的 clip 使用）
CVShapeElement.prototype._appendStylePath = function (ctx, elems) {
  let j;
  let jLen = elems.length;
  for (j = 0; j < jLen; j += 1) {
    this._appendPathNodes(ctx, elems[j].trNodes);
  }
};

// 按 trNodes 节点类型构造 canvas 子路径（moveTo/bezierCurveTo/closePath）
CVShapeElement.prototype._appendPathNodes = function (ctx, nodes) {
  let k;
  let kLen = nodes.length;
  for (k = 0; k < kLen; k += 1) {
    if (nodes[k].t === 'm') {
      ctx.moveTo(nodes[k].p[0], nodes[k].p[1]);
    } else if (nodes[k].t === 'c') {
      ctx.bezierCurveTo(nodes[k].pts[0], nodes[k].pts[1], nodes[k].pts[2], nodes[k].pts[3], nodes[k].pts[4], nodes[k].pts[5]);
    } else {
      ctx.closePath();
    }
  }
};

CVShapeElement.prototype.renderStyledShape = function (styledShape, shape) {
  if (this._isFirstFrame || shape._mdf || styledShape.transforms._mdf) {
    let shapeNodes = styledShape.trNodes;
    let paths = shape.paths;
    let i;
    let len;
    let j;
    let jLen = paths._length;
    shapeNodes.length = 0;
    let groupTransformMat = styledShape.transforms.finalTransform;
    for (j = 0; j < jLen; j += 1) {
      let pathNodes = paths.shapes[j];
      if (pathNodes && pathNodes.v) {
        len = pathNodes._length;
        for (i = 1; i < len; i += 1) {
          if (i === 1) {
            shapeNodes.push({
              t: 'm',
              p: groupTransformMat.applyToPointArray(pathNodes.v[0][0], pathNodes.v[0][1], 0),
            });
          }
          shapeNodes.push({
            t: 'c',
            pts: groupTransformMat.applyToTriplePoints(pathNodes.o[i - 1], pathNodes.i[i], pathNodes.v[i]),
          });
        }
        if (len === 1) {
          shapeNodes.push({
            t: 'm',
            p: groupTransformMat.applyToPointArray(pathNodes.v[0][0], pathNodes.v[0][1], 0),
          });
        }
        if (pathNodes.c && len) {
          shapeNodes.push({
            t: 'c',
            pts: groupTransformMat.applyToTriplePoints(pathNodes.o[i - 1], pathNodes.i[0], pathNodes.v[0]),
          });
          shapeNodes.push({
            t: 'z',
          });
        }
      }
    }
    styledShape.trNodes = shapeNodes;
  }
};

CVShapeElement.prototype.renderPath = function (pathData, itemData) {
  if (pathData.hd !== true && pathData._shouldRender) {
    let i;
    let len = itemData.styledShapes.length;
    for (i = 0; i < len; i += 1) {
      this.renderStyledShape(itemData.styledShapes[i], itemData.sh);
    }
  }
};

CVShapeElement.prototype.renderFill = function (styleData, itemData, groupTransform) {
  let styleElem = itemData.style;

  if (itemData.c._mdf || this._isFirstFrame) {
    styleElem.co = 'rgb('
      + bmFloor(itemData.c.v[0]) + ','
      + bmFloor(itemData.c.v[1]) + ','
      + bmFloor(itemData.c.v[2]) + ')';
  }
  if (itemData.o._mdf || groupTransform._opMdf || this._isFirstFrame) {
    styleElem.coOp = itemData.o.v * groupTransform.opacity;
  }
};

CVShapeElement.prototype.renderGradientFill = function (styleData, itemData, groupTransform) {
  let styleElem = itemData.style;
  let grd;
  if (!styleElem.grd || itemData.g._mdf || itemData.s._mdf || itemData.e._mdf || (styleData.t !== 1 && (itemData.h._mdf || itemData.a._mdf))) {
    let ctx = this.globalData.canvasContext;
    let pt1 = itemData.s.v;
    let pt2 = itemData.e.v;
    if (styleData.t === 1) {
      grd = ctx.createLinearGradient(pt1[0], pt1[1], pt2[0], pt2[1]);
    } else {
      let rad = Math.sqrt(Math.pow(pt1[0] - pt2[0], 2) + Math.pow(pt1[1] - pt2[1], 2));
      let ang = Math.atan2(pt2[1] - pt1[1], pt2[0] - pt1[0]);

      let percent = itemData.h.v;
      if (percent >= 1) {
        percent = 0.99;
      } else if (percent <= -1) {
        percent = -0.99;
      }
      let dist = rad * percent;
      let x = Math.cos(ang + itemData.a.v) * dist + pt1[0];
      let y = Math.sin(ang + itemData.a.v) * dist + pt1[1];
      grd = ctx.createRadialGradient(x, y, 0, pt1[0], pt1[1], rad);
    }

    let i;
    let len = styleData.g.p;
    let cValues = itemData.g.c;
    let opacity = 1;
    let len1 = itemData.g.o.length;
    for (i = 0; i < len; i += 1) {
      let index = i * 2 + 1;
      if (itemData.g._hasOpacity && len1 > index) {
        opacity = itemData.g.o[index];
      }
      grd.addColorStop(cValues[i * 4] / 100, 'rgba(' + cValues[i * 4 + 1] + ',' + cValues[i * 4 + 2] + ',' + cValues[i * 4 + 3] + ',' + opacity + ')');
    }
    styleElem.grd = grd;
  }
  styleElem.coOp = itemData.o.v * groupTransform.opacity;
};

CVShapeElement.prototype.renderStroke = function (styleData, itemData, groupTransform) {
  let styleElem = itemData.style;
  let d = itemData.d;
  if (d && (d._mdf || this._isFirstFrame)) {
    styleElem.da = d.dashArray;
    styleElem.do = d.dashoffset[0];
  }
  if (itemData.c._mdf || this._isFirstFrame) {
    styleElem.co = 'rgb(' + bmFloor(itemData.c.v[0]) + ',' + bmFloor(itemData.c.v[1]) + ',' + bmFloor(itemData.c.v[2]) + ')';
  }
  if (itemData.o._mdf || groupTransform._opMdf || this._isFirstFrame) {
    styleElem.coOp = itemData.o.v * groupTransform.opacity;
  }
  if (itemData.w._mdf || this._isFirstFrame) {
    styleElem.wi = itemData.w.v;
  }
};

CVShapeElement.prototype.destroy = function () {
  this.shapesData = null;
  this.globalData = null;
  this.canvasContext = null;
  this.stylesList.length = 0;
  this.itemsData.length = 0;
};

export default CVShapeElement;
