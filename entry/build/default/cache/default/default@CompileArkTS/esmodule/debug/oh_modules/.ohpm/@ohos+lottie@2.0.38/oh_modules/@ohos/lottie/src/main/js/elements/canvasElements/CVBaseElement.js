import assetManager from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/assetManager';
import getBlendMode from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/blendModes';
import Matrix from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/3rd_party/transformation-matrix';
import CVEffects from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/canvasElements/CVEffects';
import CVMaskElement from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/elements/canvasElements/CVMaskElement';

function CVBaseElement() {
}

let operationsMap = {
  1: 'destination-in',
  2: 'destination-out',
  3: 'destination-in',
  4: 'destination-out',
};

CVBaseElement.prototype = {
  createElements: function () {},
  initRendererElement: function () {},
  createContainerElements: function () {
    // If the layer is masked we will use two buffers to store each different states of the drawing
    // This solution is not ideal for several reason. But unfortunately, because of the recursive
    // nature of the render tree, it's the only simple way to make sure one inner mask doesn't override an outer mask.
    // TODO: try to reduce the size of these buffers to the size of the composition containing the layer
    // It might be challenging because the layer most likely is transformed in some way
    this.canvasContext = this.globalData.canvasContext;
    this.transformCanvas = this.globalData.transformCanvas;
    this.renderableEffectsManager = new CVEffects(this);
  },
  createContent: function () {},
  setBlendMode: function () {
    let globalData = this.globalData;
    if (globalData.blendMode !== this.data.bm) {
      globalData.blendMode = this.data.bm;
      let blendModeValue = getBlendMode(this.data.bm);
      globalData.canvasContext.globalCompositeOperation = blendModeValue;
    }
  },
  createRenderableComponents: function () {
    this.maskManager = new CVMaskElement(this.data, this);
  },
  hideElement: function () {
    if (!this.hidden && (!this.isInRange || this.isTransparent)) {
      this.hidden = true;
    }
  },
  showElement: function () {
    if (this.isInRange && !this.isTransparent) {
      this.hidden = false;
      this._isFirstFrame = true;
      this.maskManager._isFirstFrame = true;
    }
  },
  clearCanvas: function (canvasContext) {
    canvasContext.clearRect(
      this.transformCanvas.tx,
      this.transformCanvas.ty,
      this.transformCanvas.w * this.transformCanvas.sx,
      this.transformCanvas.h * this.transformCanvas.sy
    );
  },
  prepareLayer: function () {
    if (this.data.tt >= 1) {
      this._prepareTrackMatte();
    } else {
      this._prepareSetMatte();
    }
  },
  // track matte(tt>=1)：优先用 clip 方式（在 _beginLayerRender 的 saveLayer 之后裁剪），
  // 不支持 clip 时回退到 saveLayer 双缓冲 + destination-in 合成。
  _prepareTrackMatte: function () {
    let ctx = this.canvasContext;
    let tt = this.data.tt;
    let mask = this.comp.getElementById('tp' in this.data ? this.data.tp : this.data.ind - 1);
    if (mask && typeof mask.buildFillPath === 'function' && (tt === 1 || tt === 3) && ctx.save && ctx.clip) {
      // clip-based matte applied in _beginLayerRender (after saveLayer, on the content surface)
      this._clipMatte = mask;
      return;
    }
    this._clipMatte = null;
    if (!ctx.saveLayer) {
      return;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.saveLayer();
    //保存递归图层
    ctx.saveLayer();
    //对之前的混合模式还原成默认模式
    ctx.globalCompositeOperation = 'source-over';
  },
  // Set Matte 效果(ty=28)由 CVMatte3Effect 注册处理：查询本图层效果中的 getMatteElement，
  // 取目标图层填充形状作为 clip（与 tt 遮罩走同一 _beginLayerRender clip 路径）。
  _prepareSetMatte: function () {
    let smMask = this._findSetMatteMask();
    let smCtx = this.canvasContext;
    if (smMask && typeof smMask.buildFillPath === 'function' && smCtx.save && smCtx.clip) {
      this._clipMatte = smMask;
    } else {
      this._clipMatte = null;
    }
  },
  // 遍历本图层所有效果，找到第一个能提供 getMatteElement 的效果并返回其目标图层。
  _findSetMatteMask: function () {
    let em = this.renderableEffectsManager;
    if (!em) {
      return null;
    }
    let allEffects = [].concat(em.preContentFilters || [], em.postFilters || [], em.filters || []);
    let i;
    let eLen = allEffects.length;
    for (i = 0; i < eLen; i += 1) {
      let target = this._tryGetMatteFromEffect(allEffects[i]);
      if (target) {
        return target;
      }
    }
    return null;
  },
  _tryGetMatteFromEffect: function (effect) {
    if (!effect || typeof effect.getMatteElement !== 'function') {
      return null;
    }
    return effect.getMatteElement();
  },
  exitLayer: function () {
    if (this.data.tt >= 1) {
      if (this._clipMatte) {
        // clip-based matte handled in _beginLayerRender/_endLayerRender
        this._clipMatte = null;
        return;
      }
      if (!this.canvasContext.saveLayer || !this.canvasContext.restoreLayer) {
        return;
      }
      //恢复图层
      this.canvasContext.restoreLayer();
      //将递归图层和mask动效图层进行指定混合
      this.canvasContext.globalCompositeOperation = operationsMap[this.data.tt];
      //保存mask动效层
      this.canvasContext.saveLayer();
      //对之前的混合模式还原成默认模式
      this.canvasContext.globalCompositeOperation = 'source-over';
      // We draw the mask
      const mask = this.comp.getElementById('tp' in this.data ? this.data.tp : this.data.ind - 1);
      mask?.renderFrame(true);
      //恢复mask动效层，将matte与内容按destination-in混合
      this.canvasContext.restoreLayer();
      //恢复递归图层前，必须将混合模式重置为source-over，
      //否则restoreLayer会把destination-in带入主画布合成，导致空画布上destination-in后无内容
      this.canvasContext.globalCompositeOperation = 'source-over';
      this.canvasContext.restoreLayer();
      this.canvasContext.globalCompositeOperation = 'source-over';
    }
  },
  renderFrame: function (forceRender) {
    if (this.hidden || this.data.hd) {
      return;
    }
    if (this.data.td === 1 && !forceRender) {
      return;
    }
    this.renderTransform && this.renderTransform();
    this.renderRenderable && this.renderRenderable();
    this.setBlendMode();
    let forceRealStack = this.data.ty === 0;
    //开始处理mask数据：包含两层layer数据，需要创建两个离屏绘制上下文
    this.prepareLayer();
    this.globalData.renderer.save(forceRealStack);
    this.globalData.renderer.ctxTransform(this.finalTransform.mat.props);
    this.globalData.renderer.ctxOpacity(this.finalTransform.mProp.o.v);
    let state = this._computeLayerState();
    this._beginLayerRender(state);
    this.renderInnerContent && this.renderInnerContent();
    this._endLayerRender(state);
    this.globalData.renderer.restore(forceRealStack);
    //将两个layer数据分别绘制到两个离屏画布上，通过将离屏绘制数据结合混合模式绘制到当前显示画布上，实现mask效果
    this.exitLayer();
    this._resetShadowAndFilter();
    if (this._isFirstFrame) {
      this._isFirstFrame = false;
    }
  },
  _computeLayerState: function () {
    let hasPreContentEffects = this.renderableEffectsManager &&
      this.renderableEffectsManager.preContentFilters &&
      this.renderableEffectsManager.preContentFilters.length &&
      this.canvasContext.saveLayer;
    let hasPostEffects = this.renderableEffectsManager &&
      this.renderableEffectsManager.postFilters &&
      this.renderableEffectsManager.postFilters.length &&
      this.canvasContext.saveLayer;
    // 效果可声明绕过遮罩（如 Stroke 在 Paint Style 1/2 下，描边即图层内容，
    // 对标 SVGStrokeEffect 的 layerElement.removeAttribute('mask')）
    let bypassMasks = this.renderableEffectsManager &&
      typeof this.renderableEffectsManager.bypassesMasks === 'function' &&
      this.renderableEffectsManager.bypassesMasks();
    let hasMaskSupport = this.maskManager.hasMasks && this.canvasContext.saveLayer && !bypassMasks;
    let useClipMask = this.maskManager.hasMasks && !hasPreContentEffects &&
      !hasPostEffects && !bypassMasks && typeof this.maskManager.isAllAddMode === 'function' &&
      this.maskManager.isAllAddMode();
    let needsOuterLayer = hasPreContentEffects || hasPostEffects || (hasMaskSupport && !useClipMask);
    return {
      hasPreContentEffects: hasPreContentEffects,
      hasPostEffects: hasPostEffects,
      hasMaskSupport: hasMaskSupport,
      useClipMask: useClipMask,
      needsOuterLayer: needsOuterLayer,
    };
  },
  _beginLayerRender: function (state) {
    if (state.needsOuterLayer) {
      this.canvasContext.saveLayer();
    }
    // track-matte clip：必须在 saveLayer 之后应用，使其落在内容所在缓冲层上；
    // ArkTS 的 saveLayer 不继承父画布的 clip，故此处（缓冲层内）重新建立裁剪。
    if (this._clipMatte) {
      this._clipMatteApplied = true;
      let renderer = this.globalData.renderer;
      let ctxData = renderer.contextData;
      // 父级 contextData（comp 变换）——位于当前栈的下一层
      let compProps = ctxData.saved[ctxData.cArrPos - 1];
      this.canvasContext.save();
      renderer.save(false);
      // 将变换重置为 comp ∘ matte（与遮罩层正常渲染时的变换空间一致）
      if (this._clipMatte.renderTransform) {
        this._clipMatte.renderTransform();
      }
      let m = this.mHelper;
      m.cloneFromProps(this._clipMatte.finalTransform.mat.props);
      m.transform(
        compProps[0], compProps[1], compProps[2], compProps[3],
        compProps[4], compProps[5], compProps[6], compProps[7],
        compProps[8], compProps[9], compProps[10], compProps[11],
        compProps[12], compProps[13], compProps[14], compProps[15]
      );
      ctxData.cTr.cloneFromProps(m.props);
      ctxData.cO = 1;
      this._clipMatte.buildFillPath(this.canvasContext);
      renderer.restore(false);
    } else {
      this._clipMatteApplied = false;
    }
    if (state.useClipMask) {
      this.canvasContext.save();
      this.maskManager.applyClipMask(this.canvasContext);
    }
    // 若存在需要裁剪的效果（如 Drop Shadow），用内容 bbox 裁剪图层缓冲区，
    // 与 SVG 渲染器 filterSize=100% 一致——阴影被裁到方形 bbox 内，
    // 不透明内容遮挡后只在底部两角（方形）透出。
    // drawLayer 自身用 renderer.save/restore+setTransform 平衡状态，故这里
    // canvasContext.save/clip/restore 与 clearCanvas 的 contextData 保持一致。
    let clipRect = this.resolveContentClipRect();
    if (clipRect) {
      this.canvasContext.save();
      this.canvasContext.beginPath();
      this.canvasContext.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
      this.canvasContext.clip();
    }
    state.clipRect = clipRect;
    if (state.hasPreContentEffects) {
      this.renderableEffectsManager.renderFramePreContent();
    }
  },
  _endLayerRender: function (state) {
    // 内容绘制后撤销裁剪与阴影状态（clip 仅能通过 restore 移除）
    if (state.clipRect) {
      this.canvasContext.restore();
    }
    this.canvasContext.filter = 'none';
    //重置阴影状态，防止 restoreLayer 合成及后续图层带上阴影
    this.canvasContext.shadowColor = 'rgba(0,0,0,0)';
    this.canvasContext.shadowBlur = 0;
    this.canvasContext.shadowOffsetX = 0;
    this.canvasContext.shadowOffsetY = 0;
    if (state.hasPostEffects) {
      this.renderableEffectsManager.renderFramePostContent();
    }
    if (state.useClipMask) {
      this.canvasContext.restore();
    } else {
      this.applyMaskAlpha(state.hasMaskSupport);
    }
    if (this._clipMatteApplied) {
      this.canvasContext.restore();
      this._clipMatteApplied = false;
    }
    if (state.needsOuterLayer && this.canvasContext.restoreLayer) {
      this.canvasContext.restoreLayer();
    }
  },
  _resetShadowAndFilter: function () {
    //恢复高斯模糊的默认值，防止非高斯模糊图层也高斯模糊
    this.canvasContext.filter = 'blur(0px)';
    //兜底重置阴影状态，防止跨图层泄漏
    this.canvasContext.shadowColor = 'rgba(0,0,0,0)';
    this.canvasContext.shadowBlur = 0;
    this.canvasContext.shadowOffsetX = 0;
    this.canvasContext.shadowOffsetY = 0;
  },
  applyMaskAlpha: function (hasMaskSupport) {
    if (!hasMaskSupport) {
      return;
    }
    this.canvasContext.globalCompositeOperation = 'destination-in';
    this.canvasContext.saveLayer();
    this.canvasContext.globalCompositeOperation = 'source-over';
    this.maskManager.renderMaskAlpha();
    this.canvasContext.restoreLayer();
    this.canvasContext.globalCompositeOperation = 'source-over';
  },
  // 若任一效果声明 clipToContent（如 Drop Shadow），且本元素能提供内容 bbox，
  // 返回 {x,y,w,h}（图层本地空间），供 saveLayer 裁剪；否则返回 null。
  resolveContentClipRect: function () {
    let mgr = this.renderableEffectsManager;
    if (!mgr) {
      return null;
    }
    let filters = [].concat(mgr.preContentFilters || [], mgr.postFilters || [], mgr.filters || []);
    let wantsClip = false;
    let i;
    for (i = 0; i < filters.length; i += 1) {
      if (filters[i] && filters[i].clipToContent) {
        wantsClip = true;
        break;
      }
    }
    if (!wantsClip) {
      return null;
    }
    if (typeof this.getContentClipRect === 'function') {
      return this.getContentClipRect();
    }
    return null;
  },
  changeColor: function (color, endColor, index) {
    this._isFirstFrame = true;
    this.renderShapeColor && this.renderShapeColor(color, endColor, index);
  },
  destroy: function () {
    this.canvasContext = null;
    this.data = null;
    this.globalData = null;
    this.maskManager.destroy();
  },
  mHelper: new Matrix(),
};
CVBaseElement.prototype.hide = CVBaseElement.prototype.hideElement;
CVBaseElement.prototype.show = CVBaseElement.prototype.showElement;

export default CVBaseElement;
