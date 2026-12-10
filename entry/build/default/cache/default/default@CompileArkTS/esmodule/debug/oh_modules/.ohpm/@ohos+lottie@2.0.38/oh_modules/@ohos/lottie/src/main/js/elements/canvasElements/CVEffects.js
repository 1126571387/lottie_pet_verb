let registeredEffects = {};

function CVEffects(elem) {
    let i;
    let len = elem.data.ef ? elem.data.ef.length : 0;
    this.filters = [];
    this.preContentFilters = [];
    this.postFilters = [];
    let filterManager;
    for (i = 0; i < len; i += 1) {
        filterManager = null;
        let type = elem.data.ef[i].ty;
        if (registeredEffects[type]) {
            let Effect = registeredEffects[type].effect;
            filterManager = new Effect(elem.effectsManager.effectElements[i], elem);
        }
        if (filterManager) {
            if (typeof filterManager.applyAfterContent === 'function') {
                this.postFilters.push(filterManager);
            } else if (typeof filterManager.applyBeforeContent === 'function') {
                this.preContentFilters.push(filterManager);
            } else {
                this.filters.push(filterManager);
            }
        }
    }
    if (this.filters.length) {
        elem.addRenderableComponent(this);
    }
}

CVEffects.prototype.renderFrame = function (_isFirstFrame) {
    let i;
    let len = this.filters.length;
    for (i = 0; i < len; i += 1) {
        this.filters[i].renderFrame(_isFirstFrame);
    }
};

CVEffects.prototype.renderFramePreContent = function () {
    let i;
    let len = this.preContentFilters.length;
    for (i = 0; i < len; i += 1) {
        this.preContentFilters[i].applyBeforeContent();
    }
};

CVEffects.prototype.renderFramePostContent = function () {
    let i;
    let len = this.postFilters.length;
    for (i = 0; i < len; i += 1) {
        this.postFilters[i].applyAfterContent();
    }
};

// 是否存在声明绕过遮罩的效果（如 Stroke 在 Paint Style 1/2 下）。
// 对标 SVGStrokeEffect.initialize 中 layerElement.removeAttribute('mask')：
// 描边即图层内容时，遮罩不再裁剪描边。由 CVBaseElement._computeLayerState 使用。
CVEffects.prototype.bypassesMasks = function () {
    let all = [].concat(this.preContentFilters || [], this.postFilters || [], this.filters || []);
    let i;
    let len = all.length;
    for (i = 0; i < len; i += 1) {
        if (all[i] && typeof all[i].getBypassMasks === 'function' && all[i].getBypassMasks()) {
            return true;
        }
    }
    return false;
};

export function registerCVEffect(id, effect, countsAsEffect) {
    registeredEffects[id] = {
        effect,
        countsAsEffect,
    };
}

export default CVEffects;
