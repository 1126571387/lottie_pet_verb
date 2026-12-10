import {
  extendPrototype,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/functionExtensions';
import DynamicPropertyContainer from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/dynamicProperties';
import {
  createTypedArray,
} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/arrays';
import PropertyFactory from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/PropertyFactory';
import {LogUtil} from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/LogUtil';

function GradientProperty(elem, data, container) {
  this.data = data;
  var numStops = data.p || 0;
  this.c = createTypedArray('uint8c', numStops * 4);
  var kData = data.k || { k: [] };
  var kArray = kData.k || [];
  var firstKey = kArray[0];
  var cLength = 0;
  if (firstKey && firstKey.s) {
    cLength = firstKey.s.length - numStops * 4;
  } else if (kArray.length) {
    cLength = kArray.length - numStops * 4;
  }
  cLength = Math.max(0, cLength);
  this.o = createTypedArray('float32', cLength);
  this._cmdf = false;
  this._omdf = false;
  this._collapsable = this.checkCollapsable();
  this._hasOpacity = cLength;
  this.initDynamicPropertyContainer(container);
  this.prop = PropertyFactory.getProp(elem, kData, 1, null, this);
  this.k = this.prop.k;
  this.getValue(true);
}

GradientProperty.prototype.comparePoints = function (values, points) {
  var i = 0;
  var len = this.o.length / 2;
  var diff;
  while (i < len) {
    diff = Math.abs(values[i * 4] - values[points * 4 + i * 2]);
    if (diff > 0.01) {
      return false;
    }
    i += 1;
  }
  return true;
};

GradientProperty.prototype.checkCollapsable = function () {
  if (this.o.length / 2 !== this.c.length / 4) {
    return false;
  }
  var kArray = this.data.k ? this.data.k.k : null;
  if (!kArray || !kArray.length) {
    return false;
  }
  if (kArray[0] && kArray[0].s) {
    var i = 0;
    var len = kArray.length;
    while (i < len) {
      if (!this.comparePoints(kArray[i].s, this.data.p)) {
        return false;
      }
      i += 1;
    }
  } else if (!this.comparePoints(kArray, this.data.p)) {
    return false;
  }
  return true;
};

GradientProperty.prototype.getValue = function (forceRender) {
  if (this.prop && typeof this.prop.getValue === 'function') {
    this.prop.getValue();
  } else {
    LogUtil.warn(`GradientProperty prop.getValue is not a function,  ${this.prop}`);
  }
  this._mdf = false;
  this._cmdf = false;
  this._omdf = false;
  if (this.prop._mdf || forceRender) {
    var i;
    var numStops = this.data.p || 0;
    var len = numStops * 4;
    var mult;
    var val;
    for (i = 0; i < len; i += 1) {
      mult = i % 4 === 0 ? 100 : 255;
      val = Math.round(this.prop.v[i] * mult);
      if (this.c[i] !== val) {
        this.c[i] = val;
        this._cmdf = !forceRender;
      }
    }
    if (this.o.length) {
      len = this.prop.v.length;
      for (i = numStops * 4; i < len; i += 1) {
        mult = i % 2 === 0 ? 100 : 1;
        val = i % 2 === 0 ? Math.round(this.prop.v[i] * 100) : this.prop.v[i];
        if (this.o[i - numStops * 4] !== val) {
          this.o[i - numStops * 4] = val;
          this._omdf = !forceRender;
        }
      }
    }
    this._mdf = !forceRender;
  }
};

extendPrototype([DynamicPropertyContainer], GradientProperty);

export default GradientProperty;
