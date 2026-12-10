import lottie from './canvas_light';
import {
  setExpressionsPlugin,
  setExpressionInterfaces,
} from '../utils/common';
import Expressions from '../utils/expressions/Expressions';
import interfacesProvider from '../utils/expressions/InterfacesProvider';
import expressionPropertyDecorator from '../utils/expressions/ExpressionPropertyDecorator';
import expressionTextPropertyDecorator from '../utils/expressions/ExpressionTextPropertyDecorator';

// Canvas effects
import { registerCVEffect } from '../elements/canvasElements/CVEffects';
import CVGaussianBlurEffect from '../elements/canvasElements/effects/CVGaussianBlurEffect';
import CVFillEffect from '../elements/canvasElements/effects/CVFillEffect';
import CVStrokeEffect from '../elements/canvasElements/effects/CVStrokeEffect';
import CVTintEffect from '../elements/canvasElements/effects/CVTintEffect';
import CVDropShadowEffect from '../elements/canvasElements/effects/CVDropShadowEffect';
import CVTritoneEffect from '../elements/canvasElements/effects/CVTritoneEffect';
import CVProLevelsEffect from '../elements/canvasElements/effects/CVProLevelsEffect';
import CVMatte3Effect from '../elements/canvasElements/effects/CVMatte3Effect';

// Registering expression plugin
setExpressionsPlugin(Expressions);
setExpressionInterfaces(interfacesProvider);
expressionPropertyDecorator();
expressionTextPropertyDecorator();

// Registering canvas effects
registerCVEffect(20, CVTintEffect, true);
registerCVEffect(21, CVFillEffect, true);
registerCVEffect(22, CVStrokeEffect, false);
registerCVEffect(23, CVTritoneEffect, true);
registerCVEffect(24, CVProLevelsEffect, true);
registerCVEffect(25, CVDropShadowEffect, true);
registerCVEffect(28, CVMatte3Effect, false);
registerCVEffect(29, CVGaussianBlurEffect, true);

export default lottie;
