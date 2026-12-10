import createNS from '@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/utils/helpers/svg_elements';

function SVGStyleData(data, level) {
  this.data = data;
  this.type = data.ty;
  this.d = '';
  this.lvl = level;
  this._mdf = false;
  this.closed = data.hd === true;
  this.pElem = createNS('path');
  this.msElem = null;
}

SVGStyleData.prototype.reset = function () {
  this.d = '';
  this._mdf = false;
};

export default SVGStyleData;
